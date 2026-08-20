import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient, Role, OrderStatus, AgentAvailability } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import { z } from "zod";

dotenv.config();
const app = express();
const prisma = new PrismaClient();
app.use(cors({ origin: process.env.FRONTEND_URL || "*" }));
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || "development-secret";

type AuthReq = express.Request & { user?: { id: string; role: Role } };

function auth(roles?: Role[]) {
  return async (req: AuthReq, res: express.Response, next: express.NextFunction) => {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");
      if (!token) return res.status(401).json({ message: "Authentication required" });
      const payload = jwt.verify(token, JWT_SECRET) as { id: string; role: Role };
      if (roles && !roles.includes(payload.role)) return res.status(403).json({ message: "Forbidden" });
      req.user = payload;
      next();
    } catch {
      res.status(401).json({ message: "Invalid token" });
    }
  };
}

const registerSchema = z.object({
  name: z.string().min(2), email: z.email(), password: z.string().min(8), phone: z.string().optional()
});

app.post("/api/auth/register", async (req, res) => {
  const data = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(data.password, 10);
  const user = await prisma.user.create({ data: { ...data, passwordHash } });
  res.status(201).json({ id: user.id, email: user.email });
});

app.post("/api/auth/login", async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash)))
    return res.status(401).json({ message: "Invalid credentials" });
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: "1d" });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

function findZone(zones: any[], lat: number, lng: number) {
  return zones.find(z => lat >= z.minLat && lat <= z.maxLat && lng >= z.minLng && lng <= z.maxLng);
}

function haversine(lat1:number, lon1:number, lat2:number, lon2:number) {
  const R = 6371, p = Math.PI / 180;
  const a = 0.5 - Math.cos((lat2-lat1)*p)/2 +
    Math.cos(lat1*p)*Math.cos(lat2*p)*(1-Math.cos((lon2-lon1)*p))/2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function assignNearest(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Order not found");
  const agents = await prisma.agent.findMany({
    where: { availability: AgentAvailability.AVAILABLE, currentLat: { not: null }, currentLng: { not: null } },
    include: { user: true }
  });
  const ranked = agents.map(a => ({
    a, distance: haversine(order.pickupLat, order.pickupLng, a.currentLat!, a.currentLng!)
  })).sort((x,y) => x.distance-y.distance);
  const selected = ranked[0];
  if (!selected) return null;
  await prisma.$transaction([
    prisma.order.update({ where: { id: orderId }, data: { agentId: selected.a.userId } }),
    prisma.agent.update({ where: { id: selected.a.id }, data: { availability: AgentAvailability.BUSY } })
  ]);
  return selected.a.userId;
}

async function notify(email: string, subject: string, text: string) {
  if (!process.env.SMTP_HOST) return;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    secure: false, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({ from: process.env.MAIL_FROM, to: email, subject, text });
}

app.post("/api/orders/quote", auth([Role.CUSTOMER, Role.ADMIN]), async (req: AuthReq, res) => {
  const s = z.object({
    pickupLat:z.number(), pickupLng:z.number(), dropLat:z.number(), dropLng:z.number(),
    lengthCm:z.number().positive(), widthCm:z.number().positive(), heightCm:z.number().positive(),
    actualWeightKg:z.number().positive(), orderType:z.enum(["B2B","B2C"]), paymentType:z.enum(["PREPAID","COD"])
  });
  const d = s.parse(req.body);
  const zones = await prisma.zone.findMany();
  const pickupZone = findZone(zones, d.pickupLat, d.pickupLng);
  const dropZone = findZone(zones, d.dropLat, d.dropLng);
  if (!pickupZone || !dropZone) return res.status(400).json({ message: "Pickup/drop zone not configured" });
  const volumetricKg = d.lengthCm*d.widthCm*d.heightCm/5000;
  const billableKg = Math.max(d.actualWeightKg, volumetricKg);
  const rate = await prisma.rateCard.findFirst({
    where: { zoneFromId: pickupZone.id, zoneToId: dropZone.id, orderType: d.orderType }
  });
  if (!rate) return res.status(400).json({ message: "Rate card not configured" });
  const charge = rate.baseRate + billableKg * rate.perKgRate + (d.paymentType === "COD" ? rate.codSurcharge : 0);
  res.json({ pickupZone: pickupZone.name, dropZone: dropZone.name, volumetricKg, billableKg, charge });
});

app.post("/api/orders", auth([Role.CUSTOMER, Role.ADMIN]), async (req: AuthReq, res) => {
  const d = req.body;
  const zones = await prisma.zone.findMany();
  const pickupZone = findZone(zones, d.pickupLat, d.pickupLng);
  const dropZone = findZone(zones, d.dropLat, d.dropLng);
  if (!pickupZone || !dropZone) return res.status(400).json({ message: "Zone not configured" });
  const volumetricKg = d.lengthCm*d.widthCm*d.heightCm/5000;
  const billableKg = Math.max(d.actualWeightKg, volumetricKg);
  const rate = await prisma.rateCard.findFirst({ where: { zoneFromId: pickupZone.id, zoneToId: dropZone.id, orderType: d.orderType }});
  if (!rate) return res.status(400).json({ message: "Rate card not configured" });
  const charge = rate.baseRate + billableKg*rate.perKgRate + (d.paymentType==="COD" ? rate.codSurcharge : 0);
  const customerId = req.user!.role === Role.CUSTOMER ? req.user!.id : d.customerId;
  const order = await prisma.order.create({
    data: { ...d, customerId, pickupZoneId: pickupZone.id, dropZoneId: dropZone.id, volumetricKg, billableKg, charge,
      status: OrderStatus.CREATED, tracking: { create: { status: OrderStatus.CREATED, actorId: req.user!.id, note: "Order created" }}}
  });
  res.status(201).json(order);
});

app.post("/api/orders/:id/auto-assign", auth([Role.ADMIN]), async (req, res) => {
  const agentId = await assignNearest(req.params.id);
  if (!agentId) return res.status(404).json({ message: "No available agent" });
  res.json({ agentId });
});

app.patch("/api/orders/:id/status", auth([Role.ADMIN, Role.AGENT]), async (req: AuthReq, res) => {
  const status = req.body.status as OrderStatus;
  if (!Object.values(OrderStatus).includes(status)) return res.status(400).json({ message: "Invalid status" });
  const order = await prisma.order.update({ where: { id: req.params.id }, data: { status }, include: { customer: true }});
  await prisma.trackingEvent.create({ data: { orderId: order.id, status, actorId: req.user!.id, note: req.body.note }});
  await notify(order.customer.email, `Delivery ${order.id}: ${status}`, `Your order is now ${status}.`);
  res.json(order);
});

app.post("/api/orders/:id/reschedule", auth([Role.CUSTOMER]), async (req: AuthReq, res) => {
  const date = new Date(req.body.date);
  const order = await prisma.order.findUnique({ where: { id: req.params.id }});
  if (!order || order.customerId !== req.user!.id || order.status !== OrderStatus.FAILED)
    return res.status(400).json({ message: "Order cannot be rescheduled" });
  const updated = await prisma.order.update({ where: { id: order.id }, data: { rescheduleDate: date, status: OrderStatus.RESCHEDULED, agentId: null }});
  await prisma.trackingEvent.create({ data: { orderId: order.id, status: OrderStatus.RESCHEDULED, actorId: req.user!.id, note: `Rescheduled for ${date.toISOString()}` }});
  res.json(updated);
});

app.get("/api/orders", auth([Role.ADMIN]), async (_req, res) => {
  res.json(await prisma.order.findMany({ include: { customer:true, agent:true, pickupZone:true, dropZone:true }, orderBy:{createdAt:"desc"} }));
});

app.get("/api/orders/my", auth([Role.CUSTOMER]), async (req: AuthReq, res) => {
  res.json(await prisma.order.findMany({ where:{customerId:req.user!.id}, include:{tracking:{orderBy:{createdAt:"asc"}}}, orderBy:{createdAt:"desc"} }));
});

app.get("/api/orders/:id/tracking", auth([Role.CUSTOMER, Role.ADMIN, Role.AGENT]), async (req, res) => {
  res.json(await prisma.trackingEvent.findMany({ where:{orderId:req.params.id}, orderBy:{createdAt:"asc"}, include:{actor:{select:{name:true,role:true}}} }));
});

app.get("/api/agents/available", auth([Role.ADMIN]), async (_req,res) => {
  res.json(await prisma.agent.findMany({where:{availability:AgentAvailability.AVAILABLE},include:{user:true,zone:true}}));
});

app.get("/api/health", (_req,res) => res.json({ok:true}));

app.listen(Number(process.env.PORT || 5000), () => console.log("API running"));

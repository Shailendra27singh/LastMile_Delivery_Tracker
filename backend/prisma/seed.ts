import { PrismaClient, Role, OrderType } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: { name: "Admin", email: "admin@example.com", passwordHash, role: Role.ADMIN }
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: {},
    create: { name: "Demo Customer", email: "customer@example.com", passwordHash, role: Role.CUSTOMER }
  });

  await prisma.user.upsert({
    where: { email: "agent@example.com" },
    update: {},
    create: { name: "Demo Agent", email: "agent@example.com", passwordHash, role: Role.AGENT }
  });

  const zoneA = await prisma.zone.upsert({
    where: { name: "Zone A" },
    update: {},
    create: { name: "Zone A", minLat: 20, maxLat: 25, minLng: 70, maxLng: 80 }
  });
  const zoneB = await prisma.zone.upsert({
    where: { name: "Zone B" },
    update: {},
    create: { name: "Zone B", minLat: 25.01, maxLat: 30, minLng: 70, maxLng: 80 }
  });

  await prisma.rateCard.createMany({
    data: [
      { orderType: OrderType.B2C, zoneFromId: zoneA.id, zoneToId: zoneA.id, baseRate: 40, perKgRate: 20, codSurcharge: 30 },
      { orderType: OrderType.B2C, zoneFromId: zoneA.id, zoneToId: zoneB.id, baseRate: 80, perKgRate: 30, codSurcharge: 40 },
      { orderType: OrderType.B2B, zoneFromId: zoneA.id, zoneToId: zoneA.id, baseRate: 30, perKgRate: 15, codSurcharge: 20 },
      { orderType: OrderType.B2B, zoneFromId: zoneA.id, zoneToId: zoneB.id, baseRate: 60, perKgRate: 25, codSurcharge: 30 }
    ],
    skipDuplicates: true
  });

  console.log({ admin: admin.email, customer: customer.email });
}

main().finally(() => prisma.$disconnect());

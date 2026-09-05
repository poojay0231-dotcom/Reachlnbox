import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const demoUser = await prisma.user.upsert({
    where: { email: "dev@localhost.local" },
    update: {},
    create: {
      googleId: "local-dev-user",
      email: "dev@localhost.local",
      name: "Local Developer",
    },
  });

  console.log("Seeded demo user:", demoUser.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

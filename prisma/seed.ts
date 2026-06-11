import { PrismaClient, RoleName } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // 1. Roles
  const roles: { name: RoleName }[] = [
    { name: 'ADMIN' },
    { name: 'WAREHOUSE_MANAGER' },
    { name: 'STAFF' },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
  }
  console.log('✅ Roles seeded');

  // 2. Admin user
  const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
  const hashedPassword = await bcrypt.hash('Admin@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@warehouse.com' },
    update: {},
    create: {
      fullName: 'System Admin',
      email: 'admin@warehouse.com',
      password: hashedPassword,
      roleId: adminRole!.id,
      status: 'ACTIVE',
    },
  });
  console.log('✅ Admin user seeded — email: admin@warehouse.com | password: Admin@123');

  // 3. Warehouses
  const warehouses = [
    { code: 'HCM-01', name: 'HCM Warehouse', address: 'Ho Chi Minh City' },
    { code: 'HN-01', name: 'Hanoi Warehouse', address: 'Hanoi' },
    { code: 'DN-01', name: 'Danang Warehouse', address: 'Danang' },
  ];

  for (const w of warehouses) {
    await prisma.warehouse.upsert({
      where: { code: w.code },
      update: {},
      create: { ...w, status: 'ACTIVE' },
    });
  }
  console.log('✅ Warehouses seeded');

  // 4. Categories
  const categories = [
    { name: 'Electronics', description: 'Electronic devices and components' },
    { name: 'Accessories', description: 'Device accessories' },
    { name: 'Furniture', description: 'Office and warehouse furniture' },
  ];

  for (const c of categories) {
    await prisma.category.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
  }
  console.log('✅ Categories seeded');

  // 5. Suppliers
  const suppliers = [
    { name: 'Samsung', email: 'contact@samsung.com', contactPerson: 'Samsung Rep' },
    { name: 'Apple', email: 'contact@apple.com', contactPerson: 'Apple Rep' },
    { name: 'Dell', email: 'contact@dell.com', contactPerson: 'Dell Rep' },
  ];

  for (const s of suppliers) {
    const existing = await prisma.supplier.findUnique({ where: { email: s.email } });
    if (!existing) {
      await prisma.supplier.create({ data: { ...s, status: 'ACTIVE' } });
    }
  }
  console.log('✅ Suppliers seeded');

  console.log('\n🎉 Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

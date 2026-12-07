import envConfig from 'src/shared/config'
import { HashingService } from 'src/shared/services/hashing.service'
import { PrismaService } from 'src/shared/services/prisma.service'
import { RoleName } from 'src/shared/constants/role.constant'

const prisma = new PrismaService()
const hashingService = new HashingService()

async function main() {
  const password = await hashingService.hash(envConfig.ADMIN_PASSWORD)

  const result = await prisma.$transaction(async (db) => {
    const roles = await db.role.createMany({
      data: [
        { name: RoleName.Admin, description: 'Admin role' },
        { name: RoleName.Client, description: 'Client role' },
        { name: RoleName.Seller, description: 'Seller role' },
      ],
      skipDuplicates: true,
    })
    const adminRole = await db.role.findFirstOrThrow({
      where: { name: RoleName.Admin, deletedAt: null },
    })
    const users = await db.user.createMany({
      data: [
        {
          email: envConfig.ADMIN_EMAIL,
          password,
          name: envConfig.ADMIN_NAME,
          phoneNumber: envConfig.ADMIN_PHONE_NUMBER,
          roleId: adminRole.id,
        },
      ],
      skipDuplicates: true,
    })
    const admin = await db.user.findFirstOrThrow({
      where: { email: envConfig.ADMIN_EMAIL, deletedAt: null },
      select: { id: true, email: true, roleId: true },
    })
    if (admin.roleId !== adminRole.id) {
      throw new Error('ADMIN_EMAIL already belongs to a user without the ADMIN role')
    }

    await db.language.createMany({
      data: [
        { id: 'vi', name: 'Tiếng Việt', createdById: admin.id },
        { id: 'en', name: 'English', createdById: admin.id },
      ],
      skipDuplicates: true,
    })

    return { email: admin.email, createdRoles: roles.count, createdAdmin: users.count > 0 }
  })

  console.log(`Created ${result.createdRoles} roles`)
  console.log(`${result.createdAdmin ? 'Created admin user' : 'Admin user already exists'}: ${result.email}`)
}

main()
  .finally(() => prisma.$disconnect())
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })

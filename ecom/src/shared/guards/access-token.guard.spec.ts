import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { AccessTokenGuard } from 'src/shared/guards/access-token.guard'
import { PrismaService } from 'src/shared/services/prisma.service'
import { TokenService } from 'src/shared/services/token.service'

describe('AccessTokenGuard', () => {
  let guard: AccessTokenGuard
  const mockTokenService = { verifyAccessToken: jest.fn() }
  const mockPrisma = { role: { findUniqueOrThrow: jest.fn() } }
  const mockCache = { get: jest.fn(), set: jest.fn() }

  const makeContext = (headers: Record<string, string>, path = '/orders', method = 'GET'): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          headers,
          route: { path },
          method,
        }),
      }),
    }) as unknown as ExecutionContext

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccessTokenGuard,
        { provide: TokenService, useValue: mockTokenService },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CACHE_MANAGER, useValue: mockCache },
      ],
    }).compile()

    guard = module.get(AccessTokenGuard)
  })

  it('throws UnauthorizedException when Authorization header is missing', async () => {
    await expect(guard.canActivate(makeContext({}))).rejects.toThrow(UnauthorizedException)
  })

  it('throws UnauthorizedException when token verification fails', async () => {
    mockTokenService.verifyAccessToken.mockRejectedValue(new Error('bad jwt'))
    await expect(guard.canActivate(makeContext({ authorization: 'Bearer bad' }))).rejects.toThrow(
      UnauthorizedException,
    )
  })

  it('allows access when cached role contains matching route permission', async () => {
    mockTokenService.verifyAccessToken.mockResolvedValue({ userId: 1, roleId: 2 })
    mockCache.get.mockResolvedValue({
      id: 2,
      name: 'CLIENT',
      permissions: {
        '/orders:GET': { id: 1, path: '/orders', method: 'GET' },
      },
    })

    await expect(guard.canActivate(makeContext({ authorization: 'Bearer good' }, '/orders', 'GET'))).resolves.toBe(
      true,
    )
    expect(mockPrisma.role.findUniqueOrThrow).not.toHaveBeenCalled()
  })

  it('throws ForbiddenException when permission is missing from role', async () => {
    mockTokenService.verifyAccessToken.mockResolvedValue({ userId: 1, roleId: 2 })
    mockCache.get.mockResolvedValue({
      id: 2,
      name: 'CLIENT',
      permissions: {},
    })

    await expect(
      guard.canActivate(makeContext({ authorization: 'Bearer good' }, '/manage-order/orders', 'GET')),
    ).rejects.toThrow(ForbiddenException)
  })

  it('queries Prisma and caches role permissions on cache miss', async () => {
    mockTokenService.verifyAccessToken.mockResolvedValue({ userId: 1, roleId: 3 })
    mockCache.get.mockResolvedValue(null)
    mockPrisma.role.findUniqueOrThrow.mockResolvedValue({
      id: 3,
      name: 'SELLER',
      permissions: [{ id: 10, path: '/orders', method: 'GET' }],
    })

    await expect(guard.canActivate(makeContext({ authorization: 'Bearer good' }, '/orders', 'GET'))).resolves.toBe(
      true,
    )
    expect(mockCache.set).toHaveBeenCalledWith(
      'role:3',
      expect.objectContaining({
        id: 3,
        permissions: expect.objectContaining({
          '/orders:GET': { id: 10, path: '/orders', method: 'GET' },
        }),
      }),
      1000 * 60 * 60,
    )
  })
})

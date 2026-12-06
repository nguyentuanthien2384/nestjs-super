import { Test, TestingModule } from '@nestjs/testing'
import { AuthService } from 'src/routes/auth/auth.service'
import { AuthRepository } from 'src/routes/auth/auth.repo'
import {
  EmailNotFoundException,
  InvalidTOTPAndCodeException,
  RefreshTokenAlreadyUsedException,
  UnauthorizedAccessException,
} from 'src/routes/auth/auth.error'
import { UserStatus } from 'src/shared/constants/auth.constant'
import { InvalidPasswordException } from 'src/shared/error'
import { SharedRoleRepository } from 'src/shared/repositories/shared-role.repo'
import { SharedUserRepository } from 'src/shared/repositories/shared-user.repo'
import { TwoFactorService } from 'src/shared/services/2fa.service'
import { EmailService } from 'src/shared/services/email.service'
import { HashingService } from 'src/shared/services/hashing.service'
import { TokenService } from 'src/shared/services/token.service'

describe('AuthService', () => {
  let service: AuthService
  const mockAuthRepo = {
    findUniqueUserIncludeRole: jest.fn(),
    createDevice: jest.fn(),
    createRefreshToken: jest.fn(),
    findUniqueRefreshTokenIncludeUserRole: jest.fn(),
    rotateRefreshToken: jest.fn(),
  }
  const mockHashingService = {
    hash: jest.fn(),
    compare: jest.fn(),
  }
  const mockTokenService = {
    signAccessToken: jest.fn(),
    signRefreshToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
  }
  const mockTwoFactorService = {
    verifyTOTP: jest.fn(),
  }

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AuthRepository, useValue: mockAuthRepo },
        { provide: HashingService, useValue: mockHashingService },
        { provide: TokenService, useValue: mockTokenService },
        { provide: TwoFactorService, useValue: mockTwoFactorService },
        { provide: SharedRoleRepository, useValue: {} },
        { provide: SharedUserRepository, useValue: {} },
        { provide: EmailService, useValue: {} },
      ],
    }).compile()

    service = module.get(AuthService)
  })

  describe('login', () => {
    it('throws EmailNotFoundException when user does not exist', async () => {
      mockAuthRepo.findUniqueUserIncludeRole.mockResolvedValue(null)
      await expect(
        service.login({ email: 'missing@test.com', password: 'secret', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(EmailNotFoundException)
    })

    it('throws UnauthorizedAccessException when user is BLOCKED', async () => {
      mockAuthRepo.findUniqueUserIncludeRole.mockResolvedValue({
        id: 1,
        email: 'blocked@test.com',
        status: UserStatus.BLOCKED,
        password: 'hash',
      })
      await expect(
        service.login({ email: 'blocked@test.com', password: 'secret', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(UnauthorizedAccessException)
    })

    it('throws InvalidPasswordException when password mismatches', async () => {
      mockAuthRepo.findUniqueUserIncludeRole.mockResolvedValue({
        id: 1,
        email: 'user@test.com',
        status: UserStatus.ACTIVE,
        password: 'hash',
      })
      mockHashingService.compare.mockResolvedValue(false)
      await expect(
        service.login({ email: 'user@test.com', password: 'wrong', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(InvalidPasswordException)
    })

    it('throws InvalidTOTPAndCodeException when 2FA is enabled and no code provided', async () => {
      mockAuthRepo.findUniqueUserIncludeRole.mockResolvedValue({
        id: 1,
        email: 'user@test.com',
        status: UserStatus.ACTIVE,
        password: 'hash',
        totpSecret: 'SECRET',
      })
      mockHashingService.compare.mockResolvedValue(true)
      await expect(
        service.login({ email: 'user@test.com', password: 'secret', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(InvalidTOTPAndCodeException)
    })

    it('returns access and refresh tokens when credentials and 2FA are valid', async () => {
      mockAuthRepo.findUniqueUserIncludeRole.mockResolvedValue({
        id: 1,
        email: 'user@test.com',
        status: UserStatus.ACTIVE,
        password: 'hash',
        totpSecret: 'SECRET',
        roleId: 2,
        role: { name: 'CLIENT' },
      })
      mockHashingService.compare.mockResolvedValue(true)
      mockTwoFactorService.verifyTOTP.mockReturnValue(true)
      mockAuthRepo.createDevice.mockResolvedValue({ id: 10 })
      mockTokenService.signAccessToken.mockReturnValue('access-123')
      mockTokenService.signRefreshToken.mockReturnValue('refresh-123')
      mockTokenService.verifyRefreshToken.mockResolvedValue({ exp: Math.floor(Date.now() / 1000) + 3600 })
      mockAuthRepo.createRefreshToken.mockResolvedValue({})

      const result = await service.login({
        email: 'user@test.com',
        password: 'secret',
        totpCode: '123456',
        userAgent: 'ua',
        ip: '127.0.0.1',
      })

      expect(result).toEqual({ accessToken: 'access-123', refreshToken: 'refresh-123' })
      expect(mockAuthRepo.createRefreshToken).toHaveBeenCalledTimes(1)
    })
  })

  describe('refreshToken', () => {
    it('throws RefreshTokenAlreadyUsedException when token is not in DB', async () => {
      mockTokenService.verifyRefreshToken.mockResolvedValue({ userId: 1 })
      mockAuthRepo.findUniqueRefreshTokenIncludeUserRole.mockResolvedValue(null)

      await expect(
        service.refreshToken({ refreshToken: 'old', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(RefreshTokenAlreadyUsedException)
    })

    it('throws UnauthorizedAccessException when user is BLOCKED or soft-deleted', async () => {
      mockTokenService.verifyRefreshToken.mockResolvedValue({ userId: 1 })
      mockAuthRepo.findUniqueRefreshTokenIncludeUserRole.mockResolvedValue({
        deviceId: 5,
        user: { status: UserStatus.BLOCKED, deletedAt: null, roleId: 2, role: { name: 'CLIENT' } },
      })

      await expect(
        service.refreshToken({ refreshToken: 'old', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(UnauthorizedAccessException)

      mockAuthRepo.findUniqueRefreshTokenIncludeUserRole.mockResolvedValue({
        deviceId: 5,
        user: { status: UserStatus.ACTIVE, deletedAt: new Date(), roleId: 2, role: { name: 'CLIENT' } },
      })

      await expect(
        service.refreshToken({ refreshToken: 'old', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(UnauthorizedAccessException)
    })

    it('throws RefreshTokenAlreadyUsedException on concurrent rotation race', async () => {
      mockTokenService.verifyRefreshToken
        .mockResolvedValueOnce({ userId: 1 })
        .mockResolvedValueOnce({ exp: Math.floor(Date.now() / 1000) + 3600 })
      mockAuthRepo.findUniqueRefreshTokenIncludeUserRole.mockResolvedValue({
        deviceId: 5,
        user: { status: UserStatus.ACTIVE, deletedAt: null, roleId: 2, role: { name: 'CLIENT' } },
      })
      mockTokenService.signAccessToken.mockReturnValue('new-access')
      mockTokenService.signRefreshToken.mockReturnValue('new-refresh')
      mockAuthRepo.rotateRefreshToken.mockResolvedValue(false)

      await expect(
        service.refreshToken({ refreshToken: 'old', userAgent: 'ua', ip: '127.0.0.1' }),
      ).rejects.toBe(RefreshTokenAlreadyUsedException)
    })

    it('rotates tokens atomically on valid refresh request', async () => {
      mockTokenService.verifyRefreshToken
        .mockResolvedValueOnce({ userId: 1 })
        .mockResolvedValueOnce({ exp: Math.floor(Date.now() / 1000) + 3600 })
      mockAuthRepo.findUniqueRefreshTokenIncludeUserRole.mockResolvedValue({
        deviceId: 5,
        user: { status: UserStatus.ACTIVE, deletedAt: null, roleId: 2, role: { name: 'CLIENT' } },
      })
      mockTokenService.signAccessToken.mockReturnValue('new-access')
      mockTokenService.signRefreshToken.mockReturnValue('new-refresh')
      mockAuthRepo.rotateRefreshToken.mockResolvedValue(true)

      const res = await service.refreshToken({ refreshToken: 'old', userAgent: 'ua', ip: '127.0.0.1' })

      expect(res).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' })
      expect(mockAuthRepo.rotateRefreshToken).toHaveBeenCalledWith(
        expect.objectContaining({
          oldToken: 'old',
          newToken: 'new-refresh',
          userId: 1,
          deviceId: 5,
        }),
      )
    })
  })
})

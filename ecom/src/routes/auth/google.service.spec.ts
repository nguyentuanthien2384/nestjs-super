import { Test, TestingModule } from '@nestjs/testing'
import { google } from 'googleapis'
import { UnauthorizedAccessException } from 'src/routes/auth/auth.error'
import { AuthRepository } from 'src/routes/auth/auth.repo'
import { AuthService } from 'src/routes/auth/auth.service'
import { GoogleService } from 'src/routes/auth/google.service'
import { UserStatus } from 'src/shared/constants/auth.constant'
import { SharedRoleRepository } from 'src/shared/repositories/shared-role.repo'
import { HashingService } from 'src/shared/services/hashing.service'

describe('GoogleService', () => {
  let service: GoogleService
  const mockAuthRepository = {
    findUniqueUserIncludeRole: jest.fn(),
    createUserInclueRole: jest.fn(),
    createDevice: jest.fn(),
  }

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GoogleService,
        { provide: AuthRepository, useValue: mockAuthRepository },
        { provide: HashingService, useValue: { hash: jest.fn() } },
        { provide: SharedRoleRepository, useValue: { getClientRoleId: jest.fn() } },
        { provide: AuthService, useValue: { generateTokens: jest.fn() } },
      ],
    }).compile()

    service = module.get(GoogleService)
  })

  it('throws UnauthorizedAccessException when existing Google user is BLOCKED', async () => {
    const getTokenMock = jest.fn().mockResolvedValue({ tokens: { access_token: 'g-token' } })
    const setCredentialsMock = jest.fn()
    jest.spyOn(google.auth, 'OAuth2').mockImplementation(
      () =>
        ({
          getToken: getTokenMock,
          setCredentials: setCredentialsMock,
        }) as any,
    )
    jest.spyOn(google, 'oauth2').mockReturnValue({
      userinfo: {
        get: jest.fn().mockResolvedValue({ data: { email: 'blocked@gmail.com', name: 'Blocked' } }),
      },
    } as any)

    mockAuthRepository.findUniqueUserIncludeRole.mockResolvedValue({
      id: 99,
      email: 'blocked@gmail.com',
      status: UserStatus.BLOCKED,
      roleId: 2,
      role: { name: 'CLIENT' },
    })

    const state = Buffer.from(JSON.stringify({ userAgent: 'ua', ip: '127.0.0.1' })).toString('base64')
    await expect(service.googleCallback({ code: 'auth-code', state })).rejects.toBe(UnauthorizedAccessException)
  })
})

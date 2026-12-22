import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { BadRequestException, HttpException, Module } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { I18nContext, I18nModule, I18nService } from 'nestjs-i18n';
import { I18nMessageFormat } from 'nestjs-i18n/dist/utils/i18n-messageformat.js';
import { AuthService } from '../src/auth/auth.service.js';
import { EmailVerificationService } from '../src/email-verification/email-verification.service.js';
import { UsersService } from '../src/users/user.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { RedisService } from '../src/redis/redis.service.js';
import type { MailService } from '../src/mail/mail.service.js';
import type { SecretsService } from '../src/Secrets/secrets.service.js';
import type { SessionService } from '../src/auth/SessionService/session.service.js';

@Module({
  imports: [
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: { path: join(process.cwd(), 'src/i18n'), watch: false },
    }),
  ],
})
class PasswordValidationTestModule {}

const username = 'alice-42';
const email = 'alice@example.com';
const userId = 42n;
const token = 'test-reset-token';
const tokenKey = `forgot-password:${createHash('sha256').update(token).digest('hex')}`;
// Simulate a legacy password containing the username to check reuse precedence.
const currentPassword = 'Old1!alice-42';

let app: INestApplicationContext;
let i18n: I18nService;
let currentHash: string;

before(async () => {
  app = await NestFactory.createApplicationContext(
    PasswordValidationTestModule,
    {
      logger: false,
    },
  );
  i18n = app.get(I18nService);
  currentHash = await bcrypt.hash(currentPassword, 4);
});

after(async () => {
  await app?.close();
});

function fixture(account: 'normal' | 'new' | '42' | 'deleted' = 'normal') {
  const user = { id: userId, deleted: account === 'deleted' };
  const normalUser =
    account === 'normal' || account === 'deleted'
      ? { username, mail: email, passwd: currentHash }
      : null;
  const store = new Map<string, string>([[tokenKey, email]]);
  const updates: string[] = [];

  const prisma = {
    normal_users: {
      findUnique: async ({
        where,
      }: {
        where: { username?: string; mail?: string };
      }) =>
        normalUser && (where.username === username || where.mail === email)
          ? { ...normalUser, users: user }
          : null,
      update: async ({
        where,
        data,
      }: {
        where: { mail: string };
        data: { passwd: string };
      }) => {
        assert.equal(where.mail, email);
        updates.push(data.passwd);
      },
    },
    users: {
      findUnique: async ({ where }: { where: { id: bigint } }) =>
        account !== 'new' && where.id === userId
          ? { ...user, normal_users: normalUser }
          : null,
    },
  } as unknown as PrismaService;

  const redis = {
    client: { isReady: false },
    set: async (key: string, value: string) => {
      store.set(key, value);
    },
    getDel: async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    },
  } as unknown as RedisService;

  const mail = {
    sendEmailVerefecation: async () => undefined,
  } as unknown as MailService;
  const events = new EventEmitter2();
  const users = new UsersService(prisma, redis, mail, events, i18n);
  const verification = new EmailVerificationService(redis, mail, users, i18n);
  const auth = new AuthService(
    users,
    verification,
    redis,
    new JwtService(),
    { jwt_access_secret: '', jwt_refresh_secret: '' } as SecretsService,
    {} as SessionService,
    events,
    i18n,
  );

  return { auth, users, store, updates };
}

function badRequest(message: string) {
  return (error: unknown) => {
    assert.ok(error instanceof BadRequestException);
    assert.equal(error.getStatus(), 400);
    assert.deepEqual(error.getResponse(), {
      message,
      error: 'Bad Request',
      statusCode: 400,
    });
    return true;
  };
}

const operations = ['registration', 'reset', 'change'] as const;
type Operation = (typeof operations)[number];

function submit(
  operation: Operation,
  password: string,
  services: ReturnType<typeof fixture>,
) {
  if (operation === 'registration') {
    return services.auth.registerNewUser(
      { username, email, password },
      'https://example.test',
    );
  }
  if (operation === 'reset') {
    return services.auth.resetPassword(token, password);
  }
  return services.users.changePassword(userId, {
    currentPassword,
    newPassword: password,
  });
}

describe('password contains username', () => {
  const cases = [
    { name: 'exact username', password: 'Zz1!alice-42', rejected: true },
    { name: 'uppercase username', password: 'Zz1!ALICE-42', rejected: true },
    { name: 'mixed-case username', password: 'Zz1!aLiCe-42', rejected: true },
    { name: 'only part of username', password: 'Zz1!alice', rejected: false },
    { name: 'unrelated password', password: 'Zz1!unrelated', rejected: false },
  ];

  for (const operation of operations) {
    for (const { name, password, rejected } of cases) {
      it(`${operation}: ${name}`, async () => {
        const services = fixture(
          operation === 'registration' ? 'new' : 'normal',
        );
        const result = submit(operation, password, services);
        if (rejected) {
          await assert.rejects(
            result,
            badRequest('Password must not contain username'),
          );
          assert.equal(services.updates.length, 0);
          assert.ok(
            ![...services.store.keys()].some((key) =>
              key.startsWith('registration:'),
            ),
          );
        } else {
          await result;
          let hash: string;
          if (operation === 'registration') {
            const pending = [...services.store.entries()].find(([key]) =>
              key.startsWith('registration:'),
            );
            assert.ok(pending);
            hash = JSON.parse(pending[1]).passwordHash;
          } else {
            assert.equal(services.updates.length, 1);
            hash = services.updates[0];
          }
          assert.ok(await bcrypt.compare(password, hash));
          assert.equal(
            await bcrypt.compare(password.toLowerCase(), hash),
            false,
          );
        }
        if (operation === 'reset') {
          assert.equal(services.store.has(tokenKey), false);
        }
      });
    }
  }

  it('uses the same localized exception for all operations in French and Arabic', async () => {
    const expected = {
      fr: "Le mot de passe ne doit pas contenir le nom d'utilisateur",
      ar: 'يجب ألا تحتوي كلمة المرور على اسم المستخدم',
    };
    for (const [lang, message] of Object.entries(expected)) {
      await I18nContext.createAsync(
        new I18nContext(lang, i18n, app.get(I18nMessageFormat)),
        async () => {
          for (const operation of operations) {
            const services = fixture(
              operation === 'registration' ? 'new' : 'normal',
            );
            await assert.rejects(
              submit(operation, 'Zz1!ALICE-42', services),
              badRequest(message),
            );
          }
        },
      );
    }
  });

  it('preserves consumed reset tokens and existing error precedence', async () => {
    const services = fixture();
    await assert.rejects(
      services.auth.resetPassword(token, currentPassword),
      badRequest('New password cannot be the same as the old password'),
    );
    assert.equal(services.store.has(tokenKey), false);
    await assert.rejects(
      services.auth.resetPassword(token, 'Zz1!alice-42'),
      badRequest('Reset token is invalid or expired'),
    );
    assert.equal(services.updates.length, 0);
  });

  it('preserves current-password verification and password-reuse precedence', async () => {
    const services = fixture();
    await assert.rejects(
      services.users.changePassword(userId, {
        currentPassword: 'incorrect',
        newPassword: 'Zz1!alice-42',
      }),
      (error: unknown) =>
        error instanceof HttpException && error.getStatus() === 401,
    );
    await assert.rejects(
      services.users.changePassword(userId, {
        currentPassword,
        newPassword: currentPassword,
      }),
      badRequest('New password cannot be the same as the old password'),
    );
    assert.equal(services.updates.length, 0);
  });

  it('preserves 42-account and deleted-account restrictions', async () => {
    const oauth = fixture('42');
    await assert.rejects(
      oauth.users.changePassword(userId, {
        currentPassword,
        newPassword: 'Zz1!alice-42',
      }),
      (error: unknown) =>
        error instanceof HttpException && error.getStatus() === 403,
    );
    const deleted = fixture('deleted');
    await assert.rejects(
      deleted.auth.resetPassword(token, 'Zz1!alice-42'),
      (error: unknown) =>
        error instanceof HttpException && error.getStatus() === 404,
    );
    await assert.rejects(
      deleted.users.changePassword(userId, {
        currentPassword,
        newPassword: 'Zz1!alice-42',
      }),
      (error: unknown) =>
        error instanceof HttpException && error.getStatus() === 404,
    );
    assert.equal(deleted.store.has(tokenKey), false);
    assert.equal(oauth.updates.length, 0);
    assert.equal(deleted.updates.length, 0);
  });
});

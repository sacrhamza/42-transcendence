import 'reflect-metadata';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { isEmail, validateSync } from 'class-validator';
import { I18nModule, I18nService } from 'nestjs-i18n';
import { RegisterDto } from '../src/dto/RegisterDto.js';
import { LoginDto } from '../src/dto/LogingDto.js';
import { ForgotPasswordDto } from '../src/dto/ForgotPasswordDto.js';
import { UpdateProfileDto } from '../src/dto/update-profile.dto.js';
import { ResetPasswordDto } from '../src/dto/ResetPasswordDto.js';
import { VerifyEmailDto } from '../src/dto/VerifyEmailDto.js';
import { ChangePasswordDto } from '../src/dto/change-password.dto.js';

const options = {
  whitelist: true,
  forbidNonWhitelisted: true,
  stopAtFirstError: true,
};

const password = 'MiXeD1!Secure';

function emailDtos(email: string) {
  return [
    plainToInstance(RegisterDto, { username: 'Alice-1', email, password }),
    plainToInstance(LoginDto, { email, password }),
    plainToInstance(ForgotPasswordDto, { email }),
  ] as const;
}

@Module({
  imports: [
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: { path: join(process.cwd(), 'src/i18n'), watch: false },
      validatorOptions: options,
    }),
  ],
})
class EmailValidationTestModule {}

describe('DTO lowercase normalization', () => {
  for (const email of [
    'ALICE@EXAMPLE.COM',
    'AliCe@ExamPle.Com',
    'İ@EXAMPLE.COM',
  ]) {
    it(`normalizes email ${email} before registration, login and reset-link validation`, () => {
      const [registration, login, forgot] = emailDtos(email);

      for (const dto of [registration, login, forgot]) {
        assert.equal(dto.email, email.toLowerCase());
        assert.equal(validateSync(dto, options).length, 0);
      }
      assert.equal(registration.password, password);
      assert.equal(login.password, password);
    });
  }

  for (const value of [
    123,
    false,
    ['ALICE@EXAMPLE.COM'],
    { value: 'ALICE' },
    null,
    undefined,
  ]) {
    it(`preserves non-string input ${JSON.stringify(value)} and retains validation`, () => {
      const login = plainToInstance(LoginDto, { email: value, password });
      const forgot = plainToInstance(ForgotPasswordDto, { email: value });
      const profile = plainToInstance(UpdateProfileDto, { username: value });

      assert.deepEqual(login.email, value);
      assert.deepEqual(forgot.email, value);
      assert.deepEqual(profile.username, value);
      assert.ok(
        validateSync(login, options).some(
          (error) => error.property === 'email',
        ),
      );
      assert.ok(
        validateSync(forgot, options).some(
          (error) => error.property === 'email',
        ),
      );
      // IsOptional still skips null/undefined; the service rejects explicit null.
      assert.equal(validateSync(profile, options).length === 0, value == null);
    });
  }

  it('validates the lowercased values without trimming', () => {
    const username = plainToInstance(UpdateProfileDto, { username: ' ALICE ' });
    assert.equal(username.username, ' alice ');
    assert.ok(validateSync(username, options).length > 0);

    for (const dto of [
      plainToInstance(LoginDto, { email: ' ALICE@EXAMPLE.COM ', password }),
      plainToInstance(ForgotPasswordDto, { email: ' ALICE@EXAMPLE.COM ' }),
    ]) {
      assert.equal(dto.email, ' alice@example.com ');
      assert.ok(validateSync(dto, options).length > 0);
    }
  });

  it('keeps both profile fields optional and preserves bio casing', () => {
    const bioOnly = plainToInstance(UpdateProfileDto, { bio: 'MiXeD CASE' });
    const usernameOnly = plainToInstance(UpdateProfileDto, {
      username: 'ALiCE-123',
    });
    const empty = plainToInstance(UpdateProfileDto, {});

    assert.equal(bioOnly.username, undefined);
    assert.equal(bioOnly.bio, 'MiXeD CASE');
    assert.equal(usernameOnly.username, 'alice-123');
    assert.equal(usernameOnly.bio, undefined);
    for (const dto of [bioOnly, usernameOnly, empty]) {
      assert.equal(validateSync(dto, options).length, 0);
    }
  });

  it('keeps password and token casing unchanged', () => {
    const token = 'MiXeDTokenABC';
    const reset = plainToInstance(ResetPasswordDto, {
      token,
      newPassword: password,
    });
    const verify = plainToInstance(VerifyEmailDto, { token });
    const change = plainToInstance(ChangePasswordDto, {
      currentPassword: 'MiXeDCurrent',
      newPassword: password,
    });

    assert.equal(reset.token, token);
    assert.equal(verify.token, token);
    assert.equal(reset.newPassword, password);
    assert.equal(change.currentPassword, 'MiXeDCurrent');
    assert.equal(change.newPassword, password);
  });
});

describe('email maximum length', () => {
  for (const length of [49, 50, 51]) {
    it(`validates ${length}-character emails across registration, login and forgot-password`, () => {
      const email = 'A'.repeat(length - '@B.COM'.length) + '@B.COM';
      assert.equal(email.length, length);
      assert.ok(isEmail(email.toLowerCase()));

      for (const dto of emailDtos(email)) {
        assert.equal(dto.email, email.toLowerCase());
        const errors = validateSync(dto, options);
        if (length <= 50) {
          assert.equal(errors.length, 0);
        } else {
          assert.equal(errors.length, 1);
          assert.equal(errors[0].property, 'email');
          const message = errors[0].constraints?.maxLength;
          assert.ok(message);
          const [key, args] = message.split('|', 2);
          assert.equal(key, 'validation.MAX_LENGTH');
          const { constraints, field } = JSON.parse(args);
          assert.deepEqual(constraints, [50]);
          assert.equal(field, 'EMAIL');
        }
      }
    });
  }

  it('applies the 50-character maximum after Unicode lowercasing', () => {
    // U+0130 expands to two characters (i + combining dot) when lowercased.
    const email = 'A'.repeat(43) + 'İ@B.COM';
    assert.equal(email.length, 50);
    assert.equal(email.toLowerCase().length, 51);
    assert.ok(isEmail(email.toLowerCase()));
    for (const dto of emailDtos(email)) {
      assert.equal(dto.email, email.toLowerCase());
      assert.ok(validateSync(dto, options)[0]?.constraints?.maxLength);
    }
  });

  it('renders the email maximum-length message in English, French and Arabic', async () => {
    const app = await NestFactory.createApplicationContext(
      EmailValidationTestModule,
      {
        logger: false,
      },
    );
    try {
      const i18n = app.get(I18nService);
      const expectedMessages = {
        en: 'Email must be at most 50 characters',
        fr: 'Le champ « Adresse e-mail » doit contenir au maximum 50 caractères',
        ar: 'يجب ألا يتجاوز طول الحقل «البريد الإلكتروني» 50 حرفًا',
      };
      for (const [lang, expected] of Object.entries(expectedMessages)) {
        for (const dto of emailDtos('A'.repeat(45) + '@B.COM')) {
          const errors = await i18n.validate(dto, { lang });
          assert.equal(errors.length, 1);
          assert.equal(errors[0].property, 'email');
          assert.equal(errors[0].constraints?.maxLength, expected);
        }
      }
    } finally {
      await app.close();
    }
  });
});

import 'reflect-metadata';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RegisterDto } from '../src/dto/RegisterDto.js';
import { SearchUserDto } from '../src/dto/serchUser.dto.js';
import { UpdateProfileDto } from '../src/dto/update-profile.dto.js';

const options = {
  whitelist: true,
  forbidNonWhitelisted: true,
  stopAtFirstError: true,
};

function registration(username: unknown) {
  return plainToInstance(RegisterDto, {
    username,
    email: 'reader@example.com',
    password: 'Zz1!secure',
  });
}

describe('username validation', () => {
  const cases: [unknown, boolean, boolean, boolean][] = [
    // username, registration, profile update, search
    ['Ab', true, true, true],
    ['A0', true, true, true],
    ['Alice_123', true, true, true],
    ['Alice-123', true, true, true],
    ['A1b2', true, true, true],
    ['A', false, false, true],
    ['a_', false, false, true],
    ['a-', false, false, true],
    ['a__b', false, false, true],
    ['a--b', false, false, true],
    ['a_-b', false, false, true],
    ['a-b_c', false, false, true],
    ['a1_b', false, false, true],
    ['a1-b', false, false, true],
    ['_ab', false, false, false],
    ['-ab', false, false, false],
    ['1ab', false, false, false],
    ['a.b', false, false, false],
    ['a b', false, false, false],
    [' ab', false, false, false],
    ['ab ', false, false, false],
    ['ab\n', false, false, false],
    ['éa', false, false, false],
    ['علي', false, false, false],
    ['a😀', false, false, false],
    ['KA', true, true, false],
    ['İx', false, false, false],
    ['a'.repeat(50), true, true, true],
    ['a'.repeat(51), true, true, true],
    ['a'.repeat(74), true, true, true],
    ['a'.repeat(75), true, true, true],
    ['a'.repeat(76), false, false, false],
    ['', false, false, false],
    [123, false, false, false],
    [undefined, false, true, false],
    [null, false, true, false], // The profile service rejects explicit null.
  ];

  for (const [username, registerValid, profileValid, searchValid] of cases) {
    it(`validates ${JSON.stringify(username)} (register: ${registerValid}, profile: ${profileValid}, search: ${searchValid})`, () => {
      const profile = plainToInstance(UpdateProfileDto, { username });
      const search = plainToInstance(SearchUserDto, { username });

      assert.equal(
        validateSync(registration(username), options).length === 0,
        registerValid,
      );
      assert.equal(validateSync(profile, options).length === 0, profileValid);
      assert.equal(validateSync(search, options).length === 0, searchValid);
    });
  }

  it('lowercases registration and profile usernames and preserves search casing', () => {
    for (const username of ['ALICE-123', 'Alice-123']) {
      const register = registration(username);
      const profile = plainToInstance(UpdateProfileDto, { username });
      assert.equal(register.username, 'alice-123');
      assert.equal(profile.username, 'alice-123');
      assert.equal(validateSync(register, options).length, 0);
      assert.equal(validateSync(profile, options).length, 0);
    }
    assert.equal(registration('KA').username, 'ka');
    assert.equal(
      plainToInstance(UpdateProfileDto, { username: 'KA' }).username,
      'ka',
    );
    assert.equal(
      plainToInstance(SearchUserDto, { username: 'Alice-' }).username,
      'Alice-',
    );
  });

  it('uses the strict format translation for registration and profile updates only', () => {
    const registerErrors = validateSync(registration('a__b'), options);
    const profileErrors = validateSync(
      plainToInstance(UpdateProfileDto, { username: 'a__b' }),
      options,
    );
    const searchErrors = validateSync(
      plainToInstance(SearchUserDto, { username: '_ab' }),
      options,
    );

    assert.match(
      registerErrors[0].constraints?.matches ?? '',
      /^validation\.INVALID_USERNAME_FORMAT\|/,
    );
    assert.match(
      profileErrors[0].constraints?.matches ?? '',
      /^validation\.INVALID_USERNAME_FORMAT\|/,
    );
    assert.match(
      searchErrors[0].constraints?.matches ?? '',
      /^validation\.USERNAME_PATTERN\|/,
    );
  });

  it('uses the same 75-character maximum length translation for all three DTOs', () => {
    const username = 'a'.repeat(76);
    const dtos = [
      registration(username),
      plainToInstance(UpdateProfileDto, { username }),
      plainToInstance(SearchUserDto, { username }),
    ];

    for (const dto of dtos) {
      const error = validateSync(dto, options).find(error => error.property === 'username');
      const message = error?.constraints?.maxLength;
      assert.ok(message);
      const [key, args] = message.split('|', 2);
      assert.equal(key, 'validation.MAX_LENGTH');
      const { constraints, field } = JSON.parse(args);
      assert.deepEqual(constraints, [75]);
      assert.equal(field, 'USERNAME');
    }
  });
});

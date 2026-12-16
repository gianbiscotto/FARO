const { sanitizeBaseNickname, generateUniqueNickname } = require('../../../src/services/nicknameService');

describe('NicknameService', () => {
  test('sanitizza stringhe con spazi e caratteri speciali', () => {
    expect(sanitizeBaseNickname('Mario Rossi')).toBe('mario_rossi');
    expect(sanitizeBaseNickname('Mario.Rossi@123')).toBe('mariorossi123');
    expect(sanitizeBaseNickname('')).toBe('user');
  });

  test('genera nickname univoco tra 3 e 30 caratteri con suffisso esadecimale', async () => {
    const mockRepo = {
      findByNickname: jest.fn().mockResolvedValue(null),
    };
    const nick = await generateUniqueNickname('Mario Rossi', mockRepo);
    expect(nick.length).toBeLessThanOrEqual(30);
    expect(nick.length).toBeGreaterThanOrEqual(3);
    expect(/^[a-z0-9_-]+$/.test(nick)).toBe(true);
    expect(nick).toMatch(/^mario_rossi_[0-9a-f]{4}$/);
  });
});

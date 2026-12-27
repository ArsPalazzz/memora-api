import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  exampleMatchesCardTerm,
  normalizeCardTermVariants,
  parseExamplesResponse,
} from './exampleSentences';

describe('example sentence matching', () => {
  it('strips dictionary placeholders and a leading infinitive', () => {
    assert.deepEqual(normalizeCardTermVariants('con (someone)'), [['con']]);
    assert.deepEqual(normalizeCardTermVariants('to munch on smth'), [['munch', 'on']]);
    assert.deepEqual(normalizeCardTermVariants('to put (someone) off (doing something)'), [
      ['put', 'off'],
    ]);
    assert.deepEqual(normalizeCardTermVariants('To take smth for granted'), [
      ['take', 'for', 'granted'],
    ]);
    assert.deepEqual(normalizeCardTermVariants('To be high in carbohydrate, sugar or salt'), [
      ['be', 'high', 'in', 'carbohydrate'],
      ['be', 'high', 'in', 'sugar'],
      ['be', 'high', 'in', 'salt'],
    ]);
  });

  it('matches Gemini examples for con (someone)', () => {
    const rawText = [
      'Con artists often target vulnerable seniors by pretending to represent their utility companies over the phone.',
      'She managed to con her way into the exclusive backstage area by flashing a fake security badge.',
      'It is heartbreaking to watch online scammers con innocent people out of their life savings.',
      'He felt completely foolish after realizing how easily the smooth-talking salesman had managed',
    ].join('\n');

    assert.deepEqual(parseExamplesResponse(rawText, ['con (someone)']), [
      'Con artists often target vulnerable seniors by pretending to represent their utility companies over the phone.',
      'She managed to con her way into the exclusive backstage area by flashing a fake security badge.',
      'It is heartbreaking to watch online scammers con innocent people out of their life savings.',
    ]);
  });

  it('matches inflected and separable phrase uses', () => {
    assert.equal(
      exampleMatchesCardTerm('I like to munch on pretzels during long flights.', 'to munch on smth'),
      true
    );
    assert.equal(
      exampleMatchesCardTerm('She took the compliment for granted.', 'To take smth for granted'),
      true
    );
    assert.equal(
      exampleMatchesCardTerm(
        "Many young adults take their parents' constant emotional and financial support for granted until they live alone.",
        'To take smth for granted'
      ),
      true
    );
    assert.equal(
      exampleMatchesCardTerm(
        'She grew tired of her husband taking her daily cooking and cleaning efforts for granted.',
        'To take smth for granted'
      ),
      true
    );
    assert.equal(
      exampleMatchesCardTerm('They put the meeting off until Friday afternoon.', 'to put (someone) off (doing something)'),
      true
    );
    assert.equal(
      exampleMatchesCardTerm('Could you look after the kids tonight?', 'Look after'),
      true
    );
  });

  it('does not treat short verbs as substrings of longer words', () => {
    assert.equal(exampleMatchesCardTerm('Please consider the offer carefully.', 'con (someone)'), false);
  });

  it('treats comma-separated card fronts as alternatives', () => {
    assert.equal(exampleMatchesCardTerm('The train will arrive shortly.', 'shortly, soon'), true);
    assert.equal(exampleMatchesCardTerm('The train will arrive soon.', 'shortly, soon'), true);
    assert.equal(exampleMatchesCardTerm('Please look up the word.', 'look up, look for'), true);
    assert.equal(exampleMatchesCardTerm('I will look for my keys.', 'look up, look for'), true);
  });

  it('matches dictionary glosses with coordinated alternatives and inflected be', () => {
    const term = 'To be high in carbohydrate, sugar or salt';
    assert.equal(
      exampleMatchesCardTerm(
        'Many processed foods tend to be high in sugar and salt, which can negatively affect your long-term cardiovascular health.',
        term
      ),
      true
    );
    assert.equal(
      exampleMatchesCardTerm(
        'Athletes often consume foods that are high in carbohydrate to fuel their intense training sessions.',
        term
      ),
      true
    );
    assert.equal(
      exampleMatchesCardTerm(
        'Doctors advise patients with hypertension to avoid meals that are high in salt.',
        term
      ),
      true
    );
  });

  it('keeps all five Gemini sentences for take smth for granted', () => {
    const rawText = [
      'Many people tend to take clean drinking water for granted until they experience a severe drought.',
      'It is easy for successful actors to take their immense fame and fortune for granted after a while.',
      'We should never take the sacrifices of our frontline healthcare workers for granted during a crisis.',
      'She felt deeply hurt when her colleagues started to take her daily efforts around the office for granted.',
      "He took his wife's unwavering support for granted until she finally decided to leave him.",
    ].join('\n');

    assert.equal(parseExamplesResponse(rawText, ['To take smth for granted']).length, 5);
  });

  it('keeps Gemini sentences for a coordinated dictionary gloss', () => {
    const rawText = [
      'Many processed foods tend to be high in sugar and salt, which can negatively affect your long-term cardiovascular health.',
      'Nutritionists often warn that sports drinks are surprisingly high in carbohydrate and sugar, despite being marketed as healthy.',
      'If you are trying to manage your blood pressure, you should avoid eating snacks that are high in salt.',
      'The new dietary guidelines advise consumers to carefully check nutrition labels for foods that are high in carbohydrate.',
      'Because this traditional pastry is exceptionally high in sugar, it is usually reserved only for special holiday celebrations.',
    ].join('\n');

    assert.equal(
      parseExamplesResponse(rawText, ['To be high in carbohydrate, sugar or salt']).length,
      5
    );
  });
});

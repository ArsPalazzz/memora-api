export const DELETE_CARD_EXAMPLES = `
  DELETE FROM cards.card_examples
  WHERE card_sub = $1;
`;

export const INSERT_CARD_EXAMPLES = `
  INSERT INTO cards.card_examples (card_sub, sentence)
  SELECT $1, sentence
  FROM unnest($2::text[]) AS sentence
  RETURNING *;
`;

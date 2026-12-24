/**
 * Fast partial card search across a user's own decks.
 *
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.createExtension('pg_trgm', { ifNotExists: true });

  pgm.sql(`
    CREATE OR REPLACE FUNCTION cards.flatten_card_variants(front jsonb, back jsonb)
    RETURNS text
    LANGUAGE sql
    IMMUTABLE
    AS $$
      SELECT lower(concat_ws(' ',
        COALESCE((
          SELECT string_agg(elem, ' ')
          FROM jsonb_array_elements_text(COALESCE(front, '[]'::jsonb)) AS elem
        ), ''),
        COALESCE((
          SELECT string_agg(elem, ' ')
          FROM jsonb_array_elements_text(COALESCE(back, '[]'::jsonb)) AS elem
        ), '')
      ));
    $$;
  `);

  pgm.addColumn(
    { schema: 'cards', name: 'card' },
    {
      search_text: {
        type: 'text',
        notNull: true,
        default: '',
      },
    }
  );

  pgm.sql(`
    UPDATE cards.card
    SET search_text = cards.flatten_card_variants(front_variants, back_variants);
  `);

  pgm.sql(`
    CREATE OR REPLACE FUNCTION cards.card_search_text_tg()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
    BEGIN
      NEW.search_text := cards.flatten_card_variants(NEW.front_variants, NEW.back_variants);
      RETURN NEW;
    END;
    $$;
  `);

  pgm.sql(`
    CREATE TRIGGER card_search_text_tg
    BEFORE INSERT OR UPDATE OF front_variants, back_variants
    ON cards.card
    FOR EACH ROW
    EXECUTE FUNCTION cards.card_search_text_tg();
  `);

  pgm.sql(`
    CREATE INDEX idx_card_search_text_trgm
    ON cards.card
    USING GIN (search_text gin_trgm_ops);
  `);

  pgm.createIndex({ schema: 'cards', name: 'card' }, ['desk_sub'], {
    name: 'idx_card_desk_sub',
  });

  pgm.createIndex({ schema: 'cards', name: 'desk' }, ['creator_sub', 'status'], {
    name: 'idx_desk_creator_status',
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  pgm.dropIndex({ schema: 'cards', name: 'desk' }, 'idx_desk_creator_status');
  pgm.dropIndex({ schema: 'cards', name: 'card' }, 'idx_card_desk_sub');
  pgm.sql('DROP INDEX IF EXISTS cards.idx_card_search_text_trgm;');
  pgm.sql('DROP TRIGGER IF EXISTS card_search_text_tg ON cards.card;');
  pgm.sql('DROP FUNCTION IF EXISTS cards.card_search_text_tg();');
  pgm.dropColumn({ schema: 'cards', name: 'card' }, 'search_text');
  pgm.sql('DROP FUNCTION IF EXISTS cards.flatten_card_variants(jsonb, jsonb);');
};

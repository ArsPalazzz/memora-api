export const INSERT_CARD = `
  INSERT INTO cards.card (desk_sub, front_variants, back_variants, sub) VALUES ($1, $2::jsonb, $3::jsonb, $4) RETURNING *;
`;

export const EXIST_CARD = `
  SELECT EXISTS (SELECT 1 FROM cards.card WHERE id = $1);
`;

export const EXIST_CARD_BY_SUB = `
  SELECT EXISTS (SELECT 1 FROM cards.card WHERE sub = $1);
`;

export const EXIST_DESK = `
  SELECT EXISTS (SELECT 1 FROM cards.desk WHERE sub = $1);
`;

export const EXIST_DESK_WITH_THIS_TITLE = `
  SELECT EXISTS (
    SELECT 1
    FROM cards.desk d
    WHERE d.title = $1
      AND d.creator_sub = $2
      AND ($3::uuid IS NULL OR d.sub != $3)
      AND NOT EXISTS (
        SELECT 1 FROM cards.folder_desk fd WHERE fd.desk_sub = d.sub
      )
  );
`;

export const EXIST_DESK_WITH_THIS_TITLE_AND_FOLDER = `
  SELECT EXISTS (
    SELECT 1
    FROM cards.desk d
    INNER JOIN cards.folder_desk fd ON fd.desk_sub = d.sub
    WHERE d.title = $1
      AND fd.folder_sub = $2
      AND d.creator_sub = $3
      AND ($4::uuid IS NULL OR d.sub != $4)
  );
`;

export const EXIST_FOLDER_WITH_THIS_TITLE_AND_PARENT = `
  SELECT EXISTS (
    SELECT 1 
    FROM cards.folder
    WHERE title = $1
      AND parent_folder_sub = $2
      AND creator_sub = $3
  );
`;

export const EXIST_FOLDER_WITH_THIS_TITLE = `
  SELECT EXISTS (
    SELECT 1 
    FROM cards.folder
    WHERE title = $1
      AND parent_folder_sub IS NULL
      AND creator_sub = $2
  );
`;

export const UPDATE_LAST_TIME_PLAYED_DESK = `
    UPDATE cards.desk
    SET last_time_played = NOW()
    WHERE sub = $1
`;

export const HAVE_ACCESS_TO_DESK = `
  SELECT EXISTS (SELECT 1 FROM cards.desk WHERE sub = $1 AND creator_sub = $2);
`;

export const CAN_USER_VIEW_DESK = `
  SELECT EXISTS (
    SELECT 1
    FROM cards.desk d
    WHERE d.sub = $1
      AND d.status = 'active'
      AND d.is_inbox = false
      AND (
        d.creator_sub = $2
        OR d.visibility = 'public'
        OR (
          d.visibility = 'friends'
          AND EXISTS (
            SELECT 1
            FROM users.friendship f
            WHERE f.status = 'accepted'
              AND (
                (f.requester_sub = $2 AND f.addressee_sub = d.creator_sub)
                OR (f.requester_sub = d.creator_sub AND f.addressee_sub = $2)
              )
          )
        )
      )
  ) AS can_view;
`;

export const HAVE_ACCESS_TO_CARD = `
  SELECT EXISTS (
    SELECT 1
    FROM cards.card c
    JOIN cards.desk d ON d.sub = c.desk_sub
    WHERE c.sub = $1
      AND d.creator_sub = $2
  );
`;

export const UPDATE_DESK_SETTINGS = `
  UPDATE cards.desk_settings
  SET
    cards_per_session = $2,
    card_orientation = $3,
    front_language = $4,
    back_language = $5,
    example_language = $6,
    study_mode = $7
  WHERE desk_sub = $1;
`;

export const UPDATE_DESK = `
  UPDATE cards.desk SET title = $2, description = $3 WHERE sub = $1;
`;

export const UPDATE_DESK_WITH_VISIBILITY = `
  UPDATE cards.desk
  SET
    title = $2,
    description = $3,
    visibility = $4,
    public = ($4 = 'public')
  WHERE sub = $1;
`;

export const UPDATE_FEED_SETTINGS = `
  UPDATE cards.feed_settings
  SET card_orientation = $1, study_mode = $2
  WHERE user_sub = $3;
`;

export const UPDATE_CARD = `
  UPDATE cards.card SET front_variants = $2::jsonb, back_variants = $3::jsonb WHERE sub = $1;
`;

export const GET_CARD = `
 SELECT 
    c.sub,
    c.created_at,
    c.front_variants AS "front_variants",
    c.back_variants AS "back_variants",
    c.image_key,
    COALESCE(
        array_agg(ce.sentence ORDER BY ce.created_at) FILTER (WHERE ce.id IS NOT NULL),
        ARRAY[]::text[]
    ) AS examples
FROM cards.card c
LEFT JOIN cards.card_examples ce ON ce.card_sub = c.sub
WHERE c.sub = $1
GROUP BY 
    c.sub, 
    c.created_at, 
    c.front_variants, 
    c.back_variants,
    c.image_key;
`;

export const ARCHIVE_DESK = `
  UPDATE cards.desk SET status = 'archived' WHERE sub = $1;
`;

export const RESTORE_DESK = `
  UPDATE cards.desk SET status = 'active' WHERE sub = $1;
`;

export const DELETE_CARD = `
  DELETE FROM cards.card WHERE sub = $1;
`;

export const INSERT_DESK = `
  INSERT INTO cards.desk (sub, title, description, public, visibility, creator_sub, is_inbox)
  VALUES ($1, $2, $3, $4, $5, $6, $7)
  RETURNING created_at;
`;

export const INSERT_FOLDER = `
  INSERT INTO cards.folder (sub, title, description, creator_sub, parent_folder_sub) VALUES ($1, $2, $3, $4, $5) RETURNING created_at;
`;

export const EXIST_FOLDER_BY_SUB = `
  SELECT EXISTS (SELECT 1 FROM cards.folder WHERE sub = $1);
`;

export const ADD_DESK_TO_FOLDER = `
  INSERT INTO cards.folder_desk (folder_sub, desk_sub)
  SELECT $1, $2
  WHERE NOT EXISTS (
    SELECT 1 FROM cards.folder_desk WHERE desk_sub = $2
  );
`;

export const HAVE_ACCESS_TO_FOLDER = `
  SELECT EXISTS (SELECT 1 FROM cards.folder WHERE sub = $1 AND creator_sub = $2);
`;

export const GET_FOLDER_TREE = `
  WITH RECURSIVE folder_tree AS (
    -- Базовый случай: корневые папки
    SELECT 
      f.sub,
      f.title,
      f.description,
      f.parent_folder_sub AS "parentFolderSub",
      f.created_at AS "createdAt",
      1 AS level,
      ARRAY[f.sub] AS path,
      -- Количество досок
      (
        SELECT COUNT(*)
        FROM cards.folder_desk fd
        WHERE fd.folder_sub = f.sub
      ) AS "deskCount",
      -- Количество дочерних папок
      (
        SELECT COUNT(*)
        FROM cards.folder fc
        WHERE fc.parent_folder_sub = f.sub
      ) AS "childCount"
    FROM cards.folder f
    WHERE f.creator_sub = $1 
      AND f.parent_folder_sub IS NULL
    
    UNION ALL
    
    -- Рекурсивный случай
    SELECT 
      f.sub,
      f.title,
      f.description,
      f.parent_folder_sub AS "parentFolderSub",
      f.created_at AS "createdAt",
      ft.level + 1 AS level,
      ft.path || f.sub AS path,
      (
        SELECT COUNT(*)
        FROM cards.folder_desk fd
        WHERE fd.folder_sub = f.sub
      ) AS "deskCount",
      (
        SELECT COUNT(*)
        FROM cards.folder fc
        WHERE fc.parent_folder_sub = f.sub
      ) AS "childCount"
    FROM cards.folder f
    INNER JOIN folder_tree ft ON f.parent_folder_sub = ft.sub
    WHERE f.creator_sub = $1
  )
  SELECT 
    ft.sub,
    ft.title,
    ft.description,
    ft."parentFolderSub",
    ft."createdAt",
    ft."deskCount",
    ft."childCount",
    ft.level,
    ft.path,
    -- Получаем дочерние элементы как JSON
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'sub', c.sub,
            'title', c.title,
            'description', c.description,
            'parentFolderSub', c."parentFolderSub",
            'createdAt', c."createdAt",
            'deskCount', c."deskCount",
            'childCount', c."childCount",
            'level', c.level,
            'path', c.path,
            'children', '[]'::jsonb  -- Пустые children на этом уровне
          )
          ORDER BY c."createdAt"
        )
        FROM folder_tree c
        WHERE c."parentFolderSub" = ft.sub
      ),
      '[]'::jsonb
    ) AS children
  FROM folder_tree ft
  WHERE ft."parentFolderSub" IS NULL
  ORDER BY ft."createdAt" ASC;
`;

export const GET_FOLDER_CONTENTS = `
  -- Прямые дочерние папки (с подсчетом через отдельные рекурсивные запросы)
  SELECT
    f.sub,
    f.title,
    f.description,
    f.parent_folder_sub AS "parentFolderSub",
    f.created_at AS "createdAt",
    'folder' AS type,
    'active' AS status,
    
    NULL AS "totalCards",
    NULL AS "newCards",
    NULL AS "dueCards",
    NULL AS "learningCards",
    NULL AS "masteredCards",
    
    -- Доски в этой папке и всех её потомках
    (
      WITH RECURSIVE folder_tree AS (
        SELECT sub FROM cards.folder WHERE sub = f.sub
        UNION ALL
        SELECT fc.sub FROM cards.folder fc
        INNER JOIN folder_tree ft ON fc.parent_folder_sub = ft.sub
        WHERE fc.creator_sub = $2
      )
      SELECT COUNT(DISTINCT d.sub)
      FROM folder_tree ft
      LEFT JOIN cards.folder_desk fd ON fd.folder_sub = ft.sub
      LEFT JOIN cards.desk d ON d.sub = fd.desk_sub AND d.status = 'active'
    ) AS "deskCount",
    
    -- Папки-потомки (включая вложенные)
    (
      WITH RECURSIVE folder_tree AS (
        SELECT sub, 1 as level FROM cards.folder WHERE sub = f.sub
        UNION ALL
        SELECT fc.sub, ft.level + 1 FROM cards.folder fc
        INNER JOIN folder_tree ft ON fc.parent_folder_sub = ft.sub
        WHERE fc.creator_sub = $2
      )
      SELECT COUNT(*) - 1 FROM folder_tree
    ) AS "childCount"
    
  FROM cards.folder f
  WHERE f.parent_folder_sub = $1
    AND f.creator_sub = $2
  
  UNION ALL
  
  -- Доски в текущей папке
  SELECT
    d.sub,
    d.title,
    d.description,
    NULL AS "parentFolderSub",
    d.created_at AS "createdAt",
    'desk' AS type,
    d.status,
    
    COUNT(DISTINCT c.sub) AS "totalCards",
    COUNT(
      DISTINCT CASE
        WHEN ucs.repetitions IS NULL OR ucs.repetitions = 0
        THEN c.sub
      END
    ) AS "newCards",
    COUNT(
      DISTINCT CASE
        WHEN ucs.next_review <= NOW()
        THEN c.sub
      END
    ) AS "dueCards",
    COUNT(
      DISTINCT CASE
        WHEN ucs.repetitions > 0
             AND (ucs.next_review > NOW() OR ucs.next_review IS NULL)
             AND ucs.interval_minutes <= 43200
        THEN c.sub
      END
    ) AS "learningCards",
    COUNT(
      DISTINCT CASE
        WHEN ucs.interval_minutes > 43200
        THEN c.sub
      END
    ) AS "masteredCards",
    
    0 AS "deskCount",
    0 AS "childCount"
    
  FROM cards.desk d
  INNER JOIN cards.folder_desk fd ON fd.desk_sub = d.sub
  LEFT JOIN cards.card c ON c.desk_sub = d.sub
  LEFT JOIN cards.user_card_srs ucs ON ucs.card_sub = c.sub AND ucs.user_sub = $2
  WHERE fd.folder_sub = $1
    AND d.creator_sub = $2
    AND d.status = 'active'
  GROUP BY d.sub, d.title, d.description, d.status, d.created_at
`;
export const GET_FOLDER_INFO = `
  SELECT 
    f.sub,
    f.title,
    f.description,
    f.parent_folder_sub AS "parentFolderSub",
    f.created_at AS "createdAt",
    COUNT(DISTINCT d.sub) AS "deskCount",
    (
      SELECT COUNT(*)
      FROM cards.folder fc
      WHERE fc.parent_folder_sub = f.sub
    ) AS "childCount"
  FROM cards.folder f
  LEFT JOIN cards.folder_desk fd ON fd.folder_sub = f.sub
  LEFT JOIN cards.desk d ON d.sub = fd.desk_sub AND d.status = 'active'
  WHERE f.sub = $1
  GROUP BY f.sub, f.title, f.description, f.parent_folder_sub, f.created_at;
`;

export const GET_ROOT_FOLDERS = `
  WITH RECURSIVE folder_tree AS (
    -- Базовый случай: корневые папки (те, которые нам нужно вернуть)
    SELECT 
      f.sub,
      f.parent_folder_sub,
      f.sub AS root_folder_sub,  -- Запоминаем корневую папку для группировки
      1 AS depth
    FROM cards.folder f
    WHERE f.creator_sub = $1
      AND f.parent_folder_sub IS NULL
    
    UNION ALL
    
    -- Рекурсивный случай: все дочерние папки (включая вложенные)
    SELECT 
      f.sub,
      f.parent_folder_sub,
      ft.root_folder_sub,  -- Сохраняем ссылку на корневую папку
      ft.depth + 1
    FROM cards.folder f
    INNER JOIN folder_tree ft ON f.parent_folder_sub = ft.sub
    WHERE f.creator_sub = $1
  )
  
  SELECT 
    ft_root.sub,
    ft_root.title,
    ft_root.description,
    ft_root.parent_folder_sub,
    ft_root.created_at AS "createdAt",
    -- Считаем ВСЕ доски во ВСЕХ папках дерева (включая корневую и все вложенные)
    COUNT(DISTINCT d.sub) AS "deskCount",
    -- Считаем ВСЕ папки в дереве (включая корневую)
    COUNT(DISTINCT ft_all.sub) - 1 AS "childCount"  -- -1 чтобы исключить саму корневую папку
  FROM cards.folder ft_root
  -- Присоединяем ВСЕ папки в дереве (включая саму корневую)
  LEFT JOIN folder_tree ft_all ON ft_all.root_folder_sub = ft_root.sub
  -- Присоединяем все доски во всех папках дерева
  LEFT JOIN cards.folder_desk fd ON fd.folder_sub = ft_all.sub
  LEFT JOIN cards.desk d ON d.sub = fd.desk_sub AND d.status = 'active'
  WHERE ft_root.creator_sub = $1
    AND ft_root.parent_folder_sub IS NULL
  GROUP BY 
    ft_root.sub,
    ft_root.title,
    ft_root.description,
    ft_root.parent_folder_sub,
    ft_root.created_at
  ORDER BY ft_root.created_at DESC;
`;

export const INSERT_DESK_SETTINGS = `
  INSERT INTO cards.desk_settings (desk_sub, front_language, back_language, example_language)
  VALUES ($1, $2, $3, $4);
`;

export const GET_CARDS = `
  SELECT * FROM cards.card ORDER BY created_at DESC;
`;

export const GET_CARD_SUBS_FOR_PLAY = `
    SELECT sub
    FROM cards.card
    WHERE desk_sub = $1
    ORDER BY random()
    LIMIT $2
`;

export const GET_DESKS_BY_CREATOR_SUB = `
  SELECT
  d.sub,
  d.title,
  d.description,
  d.status,

  COUNT(DISTINCT c.sub) AS "totalCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.repetitions IS NULL OR ucs.repetitions = 0
      THEN c.sub
    END
  ) AS "newCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.next_review <= NOW()
      THEN c.sub
    END
  ) AS "dueCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.repetitions > 0
           AND (ucs.next_review > NOW() OR ucs.next_review IS NULL)
           AND ucs.interval_minutes <= 43200
      THEN c.sub
    END
  ) AS "learningCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.interval_minutes > 43200
      THEN c.sub
    END
  ) AS "masteredCards", -- FIX

  sp.nickname AS "sourceCreatorNickname"

FROM cards.desk d
LEFT JOIN cards.card c
  ON c.desk_sub = d.sub
LEFT JOIN cards.user_card_srs ucs
  ON ucs.card_sub = c.sub
 AND ucs.user_sub = $1
LEFT JOIN cards.folder_desk fd
  ON fd.desk_sub = d.sub
LEFT JOIN cards.desk_library_entry dle
  ON dle.local_desk_sub = d.sub
 AND dle.user_sub = $1
LEFT JOIN users.profile sp
  ON sp.sub = dle.source_creator_sub

WHERE d.creator_sub = $1
  AND fd.desk_sub IS NULL
  AND d.is_inbox = false

GROUP BY
  d.sub,
  d.title,
  d.status,
  d.description,
  d.created_at,
  sp.nickname

ORDER BY d.created_at DESC;
`;

export const GET_INBOX_DESK_BY_CREATOR = `
  SELECT sub
  FROM cards.desk
  WHERE creator_sub = $1
    AND is_inbox = true
    AND status = 'active'
  LIMIT 1
`;

export const GET_INBOX_NEW_CARD_COUNT = `
  SELECT COUNT(*)::int AS count
  FROM cards.card c
  INNER JOIN cards.desk d ON d.sub = c.desk_sub
  LEFT JOIN cards.user_card_srs ucs
    ON ucs.card_sub = c.sub
   AND ucs.user_sub = $1
  WHERE d.creator_sub = $1
    AND d.is_inbox = true
    AND d.status = 'active'
    AND (ucs.repetitions IS NULL OR ucs.repetitions = 0)
`;

export const GET_PUBLIC_DESKS_BY_CREATOR = `
  SELECT
    d.sub,
    d.title,
    COUNT(c.sub)::int AS card_count,
    COALESCE(SUM(c.global_like_count), 0)::int AS total_saves
  FROM cards.desk d
  LEFT JOIN cards.card c ON c.desk_sub = d.sub
  WHERE d.creator_sub = $1
    AND d.visibility = 'public'
    AND d.is_inbox = false
    AND d.status = 'active'
  GROUP BY d.sub, d.title, d.created_at
  ORDER BY d.created_at DESC
`;

export const GET_PROFILE_DESKS_BY_CREATOR = `
  SELECT
    d.sub,
    d.title,
    COUNT(c.sub)::int AS card_count,
    COALESCE(SUM(c.global_like_count), 0)::int AS total_saves
  FROM cards.desk d
  LEFT JOIN cards.card c ON c.desk_sub = d.sub
  WHERE d.creator_sub = $1
    AND d.is_inbox = false
    AND d.status = 'active'
    AND (
      d.visibility = 'public'
      OR ($2 = true AND d.visibility = 'friends')
    )
  GROUP BY d.sub, d.title, d.created_at
  ORDER BY d.created_at DESC
`;

export const GET_DESK_PUBLIC_META = `
  SELECT
    d.sub,
    d.title,
    d.description,
    d.public,
    d.visibility,
    d.status,
    d.is_inbox,
    d.creator_sub,
    p.nickname AS creator_nickname,
    COUNT(c.sub)::int AS card_count
  FROM cards.desk d
  INNER JOIN users.profile p ON p.sub = d.creator_sub
  LEFT JOIN cards.card c ON c.desk_sub = d.sub
  WHERE d.sub = $1
  GROUP BY
    d.sub,
    d.title,
    d.description,
    d.public,
    d.visibility,
    d.status,
    d.is_inbox,
    d.creator_sub,
    p.nickname
  LIMIT 1
`;

export const GET_PUBLIC_DESK_CARD_PREVIEWS = `
  SELECT
    c.sub,
    c.front_variants
  FROM cards.card c
  WHERE c.desk_sub = $1
  ORDER BY c.created_at ASC
  LIMIT $2 OFFSET $3
`;

export const GET_ARCHIVED_DESKS_BY_CREATOR_SUB = `
  SELECT
  d.sub,
  d.title,
  d.description,
  d.status,

  COUNT(DISTINCT c.sub) AS "totalCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.repetitions IS NULL OR ucs.repetitions = 0
      THEN c.sub
    END
  ) AS "newCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.next_review <= NOW()
      THEN c.sub
    END
  ) AS "dueCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.repetitions > 0
           AND (ucs.next_review > NOW() OR ucs.next_review IS NULL)
           AND ucs.interval_minutes <= 43200
      THEN c.sub
    END
  ) AS "learningCards", -- FIX

  COUNT(
    DISTINCT CASE
      WHEN ucs.interval_minutes > 43200
      THEN c.sub
    END
  ) AS "masteredCards" -- FIX

FROM cards.desk d
LEFT JOIN cards.card c
  ON c.desk_sub = d.sub
LEFT JOIN cards.user_card_srs ucs
  ON ucs.card_sub = c.sub
 AND ucs.user_sub = $1

WHERE d.creator_sub = $1 AND d.status = 'archived'

GROUP BY
  d.sub,
  d.title,
  d.status,
  d.description,
  d.created_at

ORDER BY d.created_at DESC;
`;

export const GET_DESK_SUBS_BY_CREATOR_SUB = `
  SELECT
    d.sub,
    d.title,
    fd.folder_sub AS "folderSub"
  FROM cards.desk d
  LEFT JOIN cards.folder_desk fd ON fd.desk_sub = d.sub
  WHERE d.creator_sub = $1
    AND d.is_inbox = false
  ORDER BY d.title ASC;
`;

export const GET_DESK_DETAILS = `
   WITH desk_data AS (
    SELECT 
      d.sub,
      d.title,
      d.description,
      d.visibility,
      d.created_at,
      ds.cards_per_session,
      ds.card_orientation,
      ds.front_language,
      ds.back_language,
      ds.example_language,
      ds.study_mode
    FROM cards.desk d
    LEFT JOIN cards.desk_settings ds ON ds.desk_sub = d.sub
    WHERE d.sub = $1
  ),
  desk_cards AS (
    SELECT 
      c.sub,
      c.front_variants,
      c.back_variants,
      c.image_key,
      c.created_at,
      ucs.repetitions,
      ucs.interval_minutes,
      ucs.ease_factor,
      ucs.next_review,
      ucs.last_review,
      COALESCE(
        json_agg(ce.sentence ORDER BY ce.created_at) FILTER (WHERE ce.sentence IS NOT NULL),
        '[]'::json
      ) as examples
    FROM cards.card c
    LEFT JOIN cards.user_card_srs ucs ON ucs.card_sub = c.sub AND ucs.user_sub = $2
    LEFT JOIN cards.card_examples ce ON ce.card_sub = c.sub
    WHERE c.desk_sub = $1
    GROUP BY 
      c.sub, c.front_variants, c.back_variants, c.created_at,
      c.image_key,
      ucs.repetitions, ucs.interval_minutes, ucs.ease_factor, 
      ucs.next_review, ucs.last_review
  ),
  stats_calculation AS (
    SELECT 
      COUNT(*) as total_cards,
      COUNT(CASE WHEN repetitions = 0 OR repetitions IS NULL THEN 1 END) as new_cards,
      COUNT(CASE WHEN next_review <= NOW() THEN 1 END) as due_today,
      COUNT(CASE WHEN interval_minutes > 43200 THEN 1 END) as mastered_cards,
      COALESCE(AVG(COALESCE(ease_factor, 2.5)), 0) as avg_ease_factor
    FROM desk_cards
  ),
  card_preview AS (
    SELECT *
    FROM desk_cards
    ORDER BY created_at DESC
    LIMIT $3
  )
  SELECT 
    dd.sub,
    dd.title,
    dd.description,
    dd.visibility,
    dd.created_at,
    json_build_object(
      'cards_per_session', dd.cards_per_session,
      'card_orientation', dd.card_orientation,
      'front_language', dd.front_language,
      'back_language', dd.back_language,
      'example_language', dd.example_language,
      'study_mode', dd.study_mode
    ) AS settings,
    COALESCE(
      json_agg(
        json_build_object(
          'sub', dc.sub,
          'front_variants', dc.front_variants,
          'back_variants', dc.back_variants,
          'image_key', dc.image_key,
          'created_at', dc.created_at,
          'examples', dc.examples
        )
        ORDER BY dc.created_at DESC
      ) FILTER (WHERE dc.sub IS NOT NULL), '[]'
    ) AS cards,
    json_build_object(
      'total_cards', sc.total_cards,
      'new_cards', sc.new_cards,
      'due_today', sc.due_today,
      'mastered_cards', sc.mastered_cards,
      'avg_ease_factor', sc.avg_ease_factor
    ) AS stats
  FROM desk_data dd
  LEFT JOIN card_preview dc ON true
  LEFT JOIN stats_calculation sc ON true
  GROUP BY 
    dd.sub, dd.title, dd.description, dd.visibility, dd.created_at, 
    dd.cards_per_session, dd.card_orientation,
    dd.front_language, dd.back_language, dd.example_language, dd.study_mode,
    sc.total_cards, sc.new_cards, sc.due_today, sc.mastered_cards, sc.avg_ease_factor;
`;

export const GET_DESK_CARDS = `
SELECT 
    c.sub,
    c.created_at AS "createdAt",
    c.front_variants AS "frontVariants",
    c.back_variants AS "backVariants",
    c.image_key AS "imageKey",
    COALESCE(
        array_agg(ce.sentence ORDER BY ce.created_at) FILTER (WHERE ce.id IS NOT NULL),
        ARRAY[]::text[]
    ) AS examples
FROM cards.card c
LEFT JOIN cards.card_examples ce ON ce.card_sub = c.sub
WHERE c.desk_sub = $1
GROUP BY 
    c.sub, 
    c.created_at, 
    c.front_variants, 
    c.back_variants,
    c.image_key
ORDER BY c.created_at DESC;
`;

export const GET_FOLDERS_FLAT = `
  SELECT
    f.sub,
    f.title,
    f.parent_folder_sub AS "parentFolderSub"
  FROM cards.folder f
  WHERE f.creator_sub = $1
  ORDER BY f.title ASC;
`;

export const GET_DESK_FOLDER = `
  SELECT folder_sub AS "folderSub"
  FROM cards.folder_desk
  WHERE desk_sub = $1
  LIMIT 1;
`;

export const GET_FOLDER_PARENT = `
  SELECT parent_folder_sub AS "parentFolderSub", title
  FROM cards.folder
  WHERE sub = $1;
`;

export const GET_DESK_TITLE = `
  SELECT title FROM cards.desk WHERE sub = $1;
`;

export const REMOVE_DESK_FROM_FOLDERS = `
  DELETE FROM cards.folder_desk WHERE desk_sub = $1;
`;

export const UPSERT_DESK_FOLDER_SNAPSHOT = `
  INSERT INTO cards.desk_folder_snapshot (
    desk_sub,
    folder_sub,
    title,
    description,
    parent_folder_sub,
    creator_sub
  )
  SELECT
    $2,
    f.sub,
    f.title,
    f.description,
    f.parent_folder_sub,
    f.creator_sub
  FROM cards.folder f
  WHERE f.sub = $1
  ON CONFLICT (desk_sub) DO UPDATE SET
    folder_sub = EXCLUDED.folder_sub,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    parent_folder_sub = EXCLUDED.parent_folder_sub,
    creator_sub = EXCLUDED.creator_sub;
`;

export const SNAPSHOT_ARCHIVED_DESKS_IN_FOLDER = `
  INSERT INTO cards.desk_folder_snapshot (
    desk_sub,
    folder_sub,
    title,
    description,
    parent_folder_sub,
    creator_sub
  )
  SELECT
    fd.desk_sub,
    f.sub,
    f.title,
    f.description,
    f.parent_folder_sub,
    f.creator_sub
  FROM cards.folder_desk fd
  INNER JOIN cards.folder f ON f.sub = fd.folder_sub
  INNER JOIN cards.desk d ON d.sub = fd.desk_sub
  WHERE fd.folder_sub = $1
    AND d.status = 'archived'
  ON CONFLICT (desk_sub) DO UPDATE SET
    folder_sub = EXCLUDED.folder_sub,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    parent_folder_sub = EXCLUDED.parent_folder_sub,
    creator_sub = EXCLUDED.creator_sub;
`;

export const GET_DESK_FOLDER_SNAPSHOT = `
  SELECT
    desk_sub AS "deskSub",
    folder_sub AS "folderSub",
    title,
    description,
    parent_folder_sub AS "parentFolderSub",
    creator_sub AS "creatorSub"
  FROM cards.desk_folder_snapshot
  WHERE desk_sub = $1;
`;

export const DELETE_DESK_FOLDER_SNAPSHOT = `
  DELETE FROM cards.desk_folder_snapshot WHERE desk_sub = $1;
`;

export const COUNT_ACTIVE_DESKS_IN_FOLDER = `
  SELECT COUNT(*)::int AS count
  FROM cards.folder_desk fd
  INNER JOIN cards.desk d ON d.sub = fd.desk_sub
  WHERE fd.folder_sub = $1
    AND d.status = 'active';
`;

export const COUNT_CHILD_FOLDERS = `
  SELECT COUNT(*)::int AS count
  FROM cards.folder
  WHERE parent_folder_sub = $1;
`;

export const DELETE_FOLDER = `
  DELETE FROM cards.folder WHERE sub = $1;
`;

export const DELETE_CARDS_BY_DESK_SUB = `
  DELETE FROM cards.card WHERE desk_sub = $1;
`;

export const GET_DESK_SUB_BY_TITLE_IN_FOLDER = `
  SELECT d.sub
  FROM cards.desk d
  INNER JOIN cards.folder_desk fd ON fd.desk_sub = d.sub
  WHERE d.title = $1
    AND fd.folder_sub = $2
    AND d.creator_sub = $3
  LIMIT 1;
`;

export const GET_DESK_SUB_BY_TITLE_AT_ROOT = `
  SELECT d.sub
  FROM cards.desk d
  WHERE d.title = $1
    AND d.creator_sub = $2
    AND NOT EXISTS (
      SELECT 1 FROM cards.folder_desk fd WHERE fd.desk_sub = d.sub
    )
  LIMIT 1;
`;

export const GET_DESK_CARDS_FOR_LIBRARY_CLONE = `
  SELECT
    c.id,
    c.sub,
    c.front_variants,
    c.back_variants,
    c.image_key,
    COALESCE(
      array_agg(ce.sentence ORDER BY ce.created_at) FILTER (WHERE ce.id IS NOT NULL),
      ARRAY[]::text[]
    ) AS examples
  FROM cards.card c
  LEFT JOIN cards.card_examples ce ON ce.card_sub = c.sub
  WHERE c.desk_sub = $1
  GROUP BY c.id, c.sub, c.front_variants, c.back_variants, c.image_key
  ORDER BY c.created_at ASC
`;

export const INSERT_DESK_SETTINGS_COPY = `
  INSERT INTO cards.desk_settings (
    desk_sub,
    cards_per_session,
    card_orientation,
    front_language,
    back_language,
    example_language,
    study_mode
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7);
`;

export const GET_CARDS_WITH_EXAMPLES_BY_DESK = `
  SELECT
    c.sub,
    c.front_variants,
    COALESCE(
      array_agg(ce.sentence ORDER BY ce.created_at) FILTER (WHERE ce.id IS NOT NULL),
      ARRAY[]::text[]
    ) AS examples
  FROM cards.card c
  LEFT JOIN cards.card_examples ce ON ce.card_sub = c.sub
  WHERE c.desk_sub = $1
  GROUP BY c.sub, c.front_variants;
`;

export const UPDATE_FOLDER_PARENT = `
  UPDATE cards.folder SET parent_folder_sub = $2 WHERE sub = $1;
`;

export const IS_FOLDER_DESCENDANT_OR_SELF = `
  WITH RECURSIVE descendants AS (
    SELECT sub FROM cards.folder WHERE sub = $1 AND creator_sub = $2
    UNION ALL
    SELECT f.sub
    FROM cards.folder f
    INNER JOIN descendants d ON f.parent_folder_sub = d.sub
    WHERE f.creator_sub = $2
  )
  SELECT EXISTS (SELECT 1 FROM descendants WHERE sub = $3);
`;

export const SEARCH_USER_CARDS = `
  SELECT
    c.sub,
    c.front_variants,
    c.back_variants,
    d.sub AS desk_sub,
    d.title AS desk_title,
    d.is_inbox
  FROM cards.desk d
  INNER JOIN cards.card c ON c.desk_sub = d.sub
  WHERE d.creator_sub = $1
    AND d.status = 'active'
    AND c.search_text LIKE '%' || $2 || '%' ESCAPE '\\'
  ORDER BY
    CASE
      WHEN c.search_text LIKE $2 || '%' ESCAPE '\\' THEN 0
      ELSE 1
    END,
    d.title ASC,
    c.id ASC
  LIMIT $3;
`;

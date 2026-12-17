exports.up = (pgm) => {
  pgm.createTable('blocked_email_domains', {
    id: {
      type: 'uuid',
      default: pgm.func('gen_random_uuid()'),
      notNull: true,
      primaryKey: true,
    },

    // O e-mail tem no máximo 254 caracteres. Tirando o `@` e ao menos 1 caractere antes dele,
    // sobram 252 para o domínio.
    domain: {
      type: 'varchar(252)',
      notNull: true,
      unique: true,
    },

    created_at: {
      type: 'timestamp with time zone',
      notNull: true,
      default: pgm.func("(now() at time zone 'utc')"),
    },
  });
};

exports.down = false;

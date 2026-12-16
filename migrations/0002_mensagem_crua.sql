CREATE TABLE `mensagem` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`origem` text,
	`origem_mensagem_id` text,
	`texto` text NOT NULL,
	`recebida_em` text NOT NULL,
	`processada_em` text,
	`estado` text DEFAULT 'crua',
	CONSTRAINT "mensagem_origem_valida" CHECK("mensagem"."origem" IN ('telegram')),
	CONSTRAINT "mensagem_estado_valido" CHECK("mensagem"."estado" IN ('crua','interpretada','ignorada'))
);

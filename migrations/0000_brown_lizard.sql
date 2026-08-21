CREATE TABLE `aula` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`oferta_id` integer NOT NULL,
	`data` text NOT NULL,
	`ordem` integer DEFAULT 1 NOT NULL,
	`hora_inicio` text,
	`hora_fim` text,
	`tema` text,
	`corpo_md` text,
	`estado` text DEFAULT 'prevista' NOT NULL,
	`motivo_cancel` text,
	`registrada_em` text,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	`atualizado_em` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`oferta_id`) REFERENCES `oferta`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "aula_estado_valido" CHECK("aula"."estado" IN ('prevista','rascunho','registrada','cancelada','anterior_ao_rastro'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `aula_unica` ON `aula` (`oferta_id`,`data`,`ordem`);--> statement-breakpoint
CREATE INDEX `aula_data_idx` ON `aula` ("data" DESC);--> statement-breakpoint
CREATE INDEX `aula_pendente_idx` ON `aula` (`data`) WHERE "aula"."estado" = 'prevista';--> statement-breakpoint
CREATE TABLE `definicao_versao` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`neuronio_id` integer NOT NULL,
	`texto_md` text NOT NULL,
	`semestre_id` integer,
	`criada_em` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`neuronio_id`) REFERENCES `neuronio`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`semestre_id`) REFERENCES `semestre`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `definicao_versao_idx` ON `definicao_versao` (`neuronio_id`,"criada_em" DESC);--> statement-breakpoint
CREATE TABLE `disciplina` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`sigla` text,
	`codigo` text,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `disciplina_nome_unique` ON `disciplina` (`nome`);--> statement-breakpoint
CREATE TABLE `evento` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`semestre_id` integer NOT NULL,
	`oferta_id` integer,
	`titulo` text NOT NULL,
	`tipo` text NOT NULL,
	`data` text NOT NULL,
	`hora_inicio` text,
	`observacao` text,
	FOREIGN KEY (`semestre_id`) REFERENCES `semestre`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`oferta_id`) REFERENCES `oferta`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "evento_tipo_valido" CHECK("evento"."tipo" IN ('prova','entrega','feriado','outro'))
);
--> statement-breakpoint
CREATE INDEX `evento_data_idx` ON `evento` (`data`);--> statement-breakpoint
CREATE TABLE `horario` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`oferta_id` integer NOT NULL,
	`dia_semana` integer NOT NULL,
	`hora_inicio` text NOT NULL,
	`hora_fim` text NOT NULL,
	`local` text,
	FOREIGN KEY (`oferta_id`) REFERENCES `oferta`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "horario_dia_valido" CHECK("horario"."dia_semana" BETWEEN 1 AND 7),
	CONSTRAINT "horario_intervalo_valido" CHECK("horario"."hora_fim" > "horario"."hora_inicio")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `horario_unico` ON `horario` (`oferta_id`,`dia_semana`,`hora_inicio`);--> statement-breakpoint
CREATE TABLE `neuronio` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`slug` text NOT NULL,
	`tipo` text DEFAULT 'conceito' NOT NULL,
	`definicao_md` text,
	`estado` text DEFAULT 'semente' NOT NULL,
	`origem_manual` text,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	`atualizado_em` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "neuronio_tipo_valido" CHECK("neuronio"."tipo" IN ('conceito','tecnica','tecnologia')),
	CONSTRAINT "neuronio_estado_valido" CHECK("neuronio"."estado" IN ('semente','ativo','consolidado','dormente'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `neuronio_nome_unique` ON `neuronio` (`nome`);--> statement-breakpoint
CREATE UNIQUE INDEX `neuronio_slug_unique` ON `neuronio` (`slug`);--> statement-breakpoint
CREATE INDEX `neuronio_estado_idx` ON `neuronio` (`estado`);--> statement-breakpoint
CREATE TABLE `neuronio_alias` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`neuronio_id` integer NOT NULL,
	`texto` text NOT NULL,
	FOREIGN KEY (`neuronio_id`) REFERENCES `neuronio`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `neuronio_alias_texto_unique` ON `neuronio_alias` (`texto`);--> statement-breakpoint
CREATE TABLE `nota` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`titulo` text,
	`corpo_md` text NOT NULL,
	`status` text DEFAULT 'aberta' NOT NULL,
	`resolvida_em` text,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "nota_tipo_valido" CHECK("nota"."tipo" IN ('resumo','duvida','ideia','anotacao')),
	CONSTRAINT "nota_status_valido" CHECK("nota"."status" IN ('aberta','resolvida','arquivada')),
	CONSTRAINT "nota_resolvida_tem_data" CHECK("nota"."status" <> 'resolvida' OR "nota"."resolvida_em" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `nota_pendente_idx` ON `nota` (`tipo`,`criado_em`) WHERE "nota"."status" = 'aberta';--> statement-breakpoint
CREATE TABLE `oferta` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`disciplina_id` integer NOT NULL,
	`semestre_id` integer NOT NULL,
	`turma` text,
	`professor` text,
	`situacao` text DEFAULT 'cursando' NOT NULL,
	`cor` text,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`disciplina_id`) REFERENCES `disciplina`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`semestre_id`) REFERENCES `semestre`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "oferta_situacao_valida" CHECK("oferta"."situacao" IN ('cursando','aprovado','reprovado','trancado'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oferta_disciplina_semestre` ON `oferta` (`disciplina_id`,`semestre_id`);--> statement-breakpoint
CREATE TABLE `projeto` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`descricao_md` text,
	`estado` text DEFAULT 'ideia' NOT NULL,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "projeto_estado_valido" CHECK("projeto"."estado" IN ('ideia','ativo','pausado','concluido','arquivado'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `projeto_nome_unique` ON `projeto` (`nome`);--> statement-breakpoint
CREATE TABLE `recurso` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titulo` text NOT NULL,
	`url` text,
	`caminho_local` text,
	`tipo` text,
	`disciplina_id` integer,
	`aula_id` integer,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`disciplina_id`) REFERENCES `disciplina`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`aula_id`) REFERENCES `aula`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "recurso_tipo_valido" CHECK("recurso"."tipo" IN ('slide','pdf','video','artigo','codigo','link','outro')),
	CONSTRAINT "recurso_tem_endereco" CHECK("recurso"."url" IS NOT NULL OR "recurso"."caminho_local" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `semestre` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`rotulo` text NOT NULL,
	`periodo` integer,
	`inicio` text NOT NULL,
	`fim` text NOT NULL,
	`data_adesao` text,
	`ativo` integer DEFAULT 0 NOT NULL,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "semestre_ativo_bool" CHECK("semestre"."ativo" IN (0,1)),
	CONSTRAINT "semestre_periodo_valido" CHECK("semestre"."fim" > "semestre"."inicio")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `semestre_rotulo_unique` ON `semestre` (`rotulo`);--> statement-breakpoint
CREATE UNIQUE INDEX `semestre_um_ativo` ON `semestre` (`ativo`) WHERE "semestre"."ativo" = 1;--> statement-breakpoint
CREATE TABLE `tarefa` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titulo` text NOT NULL,
	`descricao_md` text,
	`oferta_id` integer,
	`prazo` text,
	`status` text DEFAULT 'nao_iniciada' NOT NULL,
	`concluida_em` text,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`oferta_id`) REFERENCES `oferta`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "tarefa_status_valido" CHECK("tarefa"."status" IN ('nao_iniciada','em_andamento','concluida'))
);
--> statement-breakpoint
CREATE INDEX `tarefa_prazo_idx` ON `tarefa` (`prazo`) WHERE "tarefa"."status" <> 'concluida';--> statement-breakpoint
CREATE TABLE `vinculo` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`origem_tipo` text NOT NULL,
	`origem_id` integer NOT NULL,
	`destino_tipo` text NOT NULL,
	`destino_id` integer NOT NULL,
	`rotulo` text DEFAULT 'relaciona_se_com' NOT NULL,
	`fonte` text DEFAULT 'manual' NOT NULL,
	`criado_em` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "vinculo_origem_tipo_valido" CHECK("vinculo"."origem_tipo" IN ('aula','neuronio','nota','tarefa','projeto','recurso','disciplina','oferta','evento')),
	CONSTRAINT "vinculo_destino_tipo_valido" CHECK("vinculo"."destino_tipo" IN ('aula','neuronio','nota','tarefa','projeto','recurso','disciplina','oferta','evento')),
	CONSTRAINT "vinculo_rotulo_valido" CHECK("vinculo"."rotulo" IN ('relaciona_se_com','pre_requisito_de','parte_de','contrasta_com')),
	CONSTRAINT "vinculo_fonte_valida" CHECK("vinculo"."fonte" IN ('manual','sugerido','importado')),
	CONSTRAINT "vinculo_sem_laco" CHECK(NOT ("vinculo"."origem_tipo" = "vinculo"."destino_tipo" AND "vinculo"."origem_id" = "vinculo"."destino_id"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vinculo_unico` ON `vinculo` (`origem_tipo`,`origem_id`,`destino_tipo`,`destino_id`,`rotulo`);--> statement-breakpoint
CREATE INDEX `vinculo_origem_idx` ON `vinculo` (`origem_tipo`,`origem_id`);--> statement-breakpoint
CREATE INDEX `vinculo_destino_idx` ON `vinculo` (`destino_tipo`,`destino_id`);
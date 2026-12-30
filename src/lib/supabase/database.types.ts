export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      acessos: {
        Row: {
          aparelho: string | null
          criado_em: string
          id: number
          ip: string | null
          local: string | null
          metodo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          aparelho?: string | null
          criado_em?: string
          id?: never
          ip?: string | null
          local?: string | null
          metodo: string
          usuario_id: string
        }
        Update: {
          aparelho?: string | null
          criado_em?: string
          id?: never
          ip?: string | null
          local?: string | null
          metodo?: string
          usuario_id?: string
        }
        Relationships: []
      }
      alunos: {
        Row: {
          atualizado_em: string
          bairro: string | null
          cidade: string | null
          cidade_ibge: number | null
          cep: string | null
          ficha_drive_id: string | null
          observacao: string | null
          pagamento_observacao: string | null
          como_conheceu: string | null
          consentimento_marketing_em: string | null
          cpf: string
          criado_em: string
          drive_folder_id: string | null
          email: string | null
          escolaridade: string | null
          extras: NonNullable<Json>
          foto_drive_id: string | null
          genero: string | null
          id: string
          interesse_outro_curso: string | null
          matricula_numero: number
          nascimento: string
          origem_detalhe_id: string | null
          origem_id: string | null
          origem_indicacao: string | null
          indicado_por_id: string | null
          nome: string
          pasta_status: Database["public"]["Enums"]["pasta_status"]
          telefone: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          bairro?: string | null
          cidade?: string | null
          cidade_ibge?: number | null
          cep?: string | null
          ficha_drive_id?: string | null
          observacao?: string | null
          pagamento_observacao?: string | null
          como_conheceu?: string | null
          consentimento_marketing_em?: string | null
          cpf: string
          criado_em?: string
          drive_folder_id?: string | null
          email?: string | null
          escolaridade?: string | null
          extras?: NonNullable<Json>
          foto_drive_id?: string | null
          genero?: string | null
          id?: string
          interesse_outro_curso?: string | null
          matricula_numero?: never
          nascimento: string
          origem_detalhe_id?: string | null
          origem_id?: string | null
          origem_indicacao?: string | null
          indicado_por_id?: string | null
          nome: string
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          atualizado_em?: string
          bairro?: string | null
          cidade?: string | null
          cidade_ibge?: number | null
          cep?: string | null
          ficha_drive_id?: string | null
          observacao?: string | null
          pagamento_observacao?: string | null
          como_conheceu?: string | null
          consentimento_marketing_em?: string | null
          cpf?: string
          criado_em?: string
          drive_folder_id?: string | null
          email?: string | null
          escolaridade?: string | null
          extras?: NonNullable<Json>
          foto_drive_id?: string | null
          genero?: string | null
          id?: string
          interesse_outro_curso?: string | null
          matricula_numero?: never
          nascimento?: string
          origem_detalhe_id?: string | null
          origem_id?: string | null
          origem_indicacao?: string | null
          indicado_por_id?: string | null
          nome?: string
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
          uf?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alunos_origem_detalhe_fkey"
            columns: ["origem_detalhe_id", "origem_id"]
            isOneToOne: false
            referencedRelation: "origens"
            referencedColumns: ["id", "pai_id"]
          },
          {
            foreignKeyName: "alunos_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "origens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alunos_indicado_por_id_fkey"
            columns: ["indicado_por_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },]
      }
      atividades: {
        Row: {
          acao: string
          antes: Json | null
          criado_em: string
          depois: Json | null
          id: number
          registro_id: string | null
          tabela: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          antes?: Json | null
          criado_em?: string
          depois?: Json | null
          id?: never
          registro_id?: string | null
          tabela: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          antes?: Json | null
          criado_em?: string
          depois?: Json | null
          id?: never
          registro_id?: string | null
          tabela?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      backups: {
        Row: {
          arquivo_id: string | null
          criado_em: string
          erro: string | null
          id: number
          linhas: number | null
          nome: string | null
          ok: boolean
          origem: string
        }
        Insert: {
          arquivo_id?: string | null
          criado_em?: string
          erro?: string | null
          id?: number
          linhas?: number | null
          nome?: string | null
          ok: boolean
          origem: string
        }
        Update: {
          arquivo_id?: string | null
          criado_em?: string
          erro?: string | null
          id?: number
          linhas?: number | null
          nome?: string | null
          ok?: boolean
          origem?: string
        }
        Relationships: []
      }
      cursos: {
        Row: {
          ativo: boolean
          duracao_meses: number | null
          id: string
          modalidade: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          duracao_meses?: number | null
          id?: string
          modalidade: string
          nome: string
        }
        Update: {
          ativo?: boolean
          duracao_meses?: number | null
          id?: string
          modalidade?: string
          nome?: string
        }
        Relationships: []
      }
      documentos: {
        Row: {
          aluno_id: string
          drive_file_id: string | null
          enviado_em: string | null
          id: string
          matricula_id: string | null
          status: Database["public"]["Enums"]["documento_status"]
          tipo_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          drive_file_id?: string | null
          enviado_em?: string | null
          id?: string
          matricula_id?: string | null
          status?: Database["public"]["Enums"]["documento_status"]
          tipo_id: string
        }
        Update: {
          aluno_id?: string
          drive_file_id?: string | null
          enviado_em?: string | null
          id?: string
          matricula_id?: string | null
          status?: Database["public"]["Enums"]["documento_status"]
          tipo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_matricula_id_aluno_id_fkey"
            columns: ["matricula_id", "aluno_id"]
            isOneToOne: false
            referencedRelation: "matriculas"
            referencedColumns: ["id", "aluno_id"]
          },
          {
            foreignKeyName: "documentos_matricula_id_aluno_id_fkey"
            columns: ["matricula_id", "aluno_id"]
            isOneToOne: false
            referencedRelation: "pendencias"
            referencedColumns: ["matricula_id", "aluno_id"]
          },
          {
            foreignKeyName: "documentos_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "tipos_documento"
            referencedColumns: ["id"]
          },
        ]
      }
      ex_alunos_contatos: {
        Row: {
          id: number
          aluno_id: string
          contatado_por: string
          contatado_em: string
        }
        Insert: {
          id?: never
          aluno_id: string
          contatado_por?: string
          contatado_em?: string
        }
        Update: {
          id?: never
          aluno_id?: string
          contatado_por?: string
          contatado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "ex_alunos_contatos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ex_alunos_contatos_contatado_por_fkey"
            columns: ["contatado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      exigencia_cursos: {
        Row: { curso_id: string; exigencia_id: string; id: string }
        ComputedFields: never
        Insert: { curso_id: string; exigencia_id: string; id?: string }
        Update: { curso_id?: string; exigencia_id?: string; id?: string }
        Relationships: [
          { foreignKeyName: "exigencia_cursos_curso_id_fkey"; columns: ["curso_id"]; isOneToOne: false; referencedRelation: "cursos"; referencedColumns: ["id"] },
          { foreignKeyName: "exigencia_cursos_exigencia_id_fkey"; columns: ["exigencia_id"]; isOneToOne: false; referencedRelation: "exigencias"; referencedColumns: ["id"] },
        ]
      }
      exigencia_documentos: {
        Row: { exigencia_id: string; id: string; tipo_id: string }
        ComputedFields: never
        Insert: { exigencia_id: string; id?: string; tipo_id: string }
        Update: { exigencia_id?: string; id?: string; tipo_id?: string }
        Relationships: [
          { foreignKeyName: "exigencia_documentos_exigencia_id_fkey"; columns: ["exigencia_id"]; isOneToOne: false; referencedRelation: "exigencias"; referencedColumns: ["id"] },
          { foreignKeyName: "exigencia_documentos_tipo_id_fkey"; columns: ["tipo_id"]; isOneToOne: false; referencedRelation: "tipos_documento"; referencedColumns: ["id"] },
        ]
      }
      exigencias: {
        Row: { ativo: boolean; criado_em: string; id: string; nome: string; todos_cursos: boolean }
        ComputedFields: never
        Insert: { ativo?: boolean; criado_em?: string; id?: string; nome: string; todos_cursos?: boolean }
        Update: { ativo?: boolean; criado_em?: string; id?: string; nome?: string; todos_cursos?: boolean }
        Relationships: []
      }
      fotos_entrega: {
        Row: {
          aluno_id: string
          drive_file_id: string
          enviado_em: string
          id: string
          matricula_id: string | null
          nome_arquivo: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          drive_file_id: string
          enviado_em?: string
          id?: string
          matricula_id?: string | null
          nome_arquivo: string
          tipo?: string
        }
        Update: {
          aluno_id?: string
          drive_file_id?: string
          enviado_em?: string
          id?: string
          matricula_id?: string | null
          nome_arquivo?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "fotos_entrega_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      habilitacoes: {
        Row: { ativo: boolean; curso_id: string; id: string; nome: string }
        ComputedFields: never
        Insert: { ativo?: boolean; curso_id: string; id?: string; nome: string }
        Update: { ativo?: boolean; curso_id?: string; id?: string; nome?: string }
        Relationships: [
          { foreignKeyName: "habilitacoes_curso_id_fkey"; columns: ["curso_id"]; isOneToOne: false; referencedRelation: "cursos"; referencedColumns: ["id"] },
        ]
      }
      historico: {
        Row: {
          acao: string
          aluno_id: string
          antes: Json | null
          criado_em: string
          depois: Json | null
          id: number
          tabela: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          aluno_id: string
          antes?: Json | null
          criado_em?: string
          depois?: Json | null
          id?: never
          tabela: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          aluno_id?: string
          antes?: Json | null
          criado_em?: string
          depois?: Json | null
          id?: never
          tabela?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      instituicoes_certificadoras: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          tem_plataforma: boolean
          tem_prova_unica: boolean
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          tem_plataforma?: boolean
          tem_prova_unica?: boolean
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          tem_plataforma?: boolean
          tem_prova_unica?: boolean
        }
        Relationships: []
      }
      interessados: {
        Row: {
          id: string
          nome: string
          telefone: string | null
          curso_id: string | null
          origem_id: string | null
          vendedor_id: string | null
          observacao: string | null
          retorno_em: string | null
          situacao: "novo" | "conversa" | "matriculou" | "desistiu"
          motivo: string | null
          aluno_id: string | null
          ex_aluno_id: string | null
          criado_por: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          nome: string
          telefone?: string | null
          curso_id?: string | null
          origem_id?: string | null
          vendedor_id?: string | null
          observacao?: string | null
          retorno_em?: string | null
          situacao?: "novo" | "conversa" | "matriculou" | "desistiu"
          motivo?: string | null
          aluno_id?: string | null
          ex_aluno_id?: string | null
          criado_por?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: {
          id?: string
          nome?: string
          telefone?: string | null
          curso_id?: string | null
          origem_id?: string | null
          vendedor_id?: string | null
          observacao?: string | null
          retorno_em?: string | null
          situacao?: "novo" | "conversa" | "matriculou" | "desistiu"
          motivo?: string | null
          aluno_id?: string | null
          ex_aluno_id?: string | null
          criado_por?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "interessados_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_ex_aluno_id_fkey"
            columns: ["ex_aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "origens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "vendedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      lembretes: {
        Row: {
          aluno_id: string | null
          criado_em: string
          criado_por: string
          data: string
          feito_em: string | null
          feito_por: string | null
          id: string
          texto: string
        }
        Insert: {
          aluno_id?: string | null
          criado_em?: string
          criado_por?: string
          data: string
          feito_em?: string | null
          feito_por?: string | null
          id?: string
          texto: string
        }
        Update: {
          aluno_id?: string | null
          criado_em?: string
          criado_por?: string
          data?: string
          feito_em?: string | null
          feito_por?: string | null
          id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "lembretes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_feito_por_fkey"
            columns: ["feito_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      matriculas: {
        Row: {
          aluno_id: string
          boleto_cobranca: string | null
          boleto_condicoes: string | null
          boleto_primeira_parcela: string | null
          boleto_ultima_parcela: string | null
          certificado_chegou_em: string | null
          certificado_solicitado_em: string | null
          curso_id: string
          habilitacao_id: string | null
          data_conclusao: string | null
          data_inicio: string
          data_retirada_certificado: string | null
          forma_pagamento: Database["public"]["Enums"]["forma_pagamento"] | null
          id: string
          instituicao_certificadora: string | null
          instituicao_id: string | null
          liberacao_login: string | null
          nivelamento: boolean
          periodo_plataforma_meses: number | null
          polo_id: string | null
          prazo_max_conclusao: string | null
          prazo_min_conclusao: string | null
          preco: number | null
          provas: Database["public"]["Enums"]["modalidade_prova"] | null
          prova_unica: boolean
          data_prova: string | null
          retirada_agendada: string | null
          status: Database["public"]["Enums"]["matricula_status"]
          vendedor: string | null
          vendedor_id: string | null
          plataforma_email: string | null
          plataforma_senha_cifrada: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          boleto_cobranca?: string | null
          boleto_condicoes?: string | null
          boleto_primeira_parcela?: string | null
          boleto_ultima_parcela?: string | null
          certificado_chegou_em?: string | null
          certificado_solicitado_em?: string | null
          curso_id: string
          habilitacao_id?: string | null
          data_conclusao?: string | null
          data_inicio?: string
          data_retirada_certificado?: string | null
          forma_pagamento?:
            | Database["public"]["Enums"]["forma_pagamento"]
            | null
          id?: string
          instituicao_certificadora?: string | null
          instituicao_id?: string | null
          liberacao_login?: string | null
          nivelamento?: boolean
          periodo_plataforma_meses?: number | null
          polo_id?: string | null
          prazo_max_conclusao?: string | null
          prazo_min_conclusao?: string | null
          preco?: number | null
          provas?: Database["public"]["Enums"]["modalidade_prova"] | null
          prova_unica?: boolean
          data_prova?: string | null
          retirada_agendada?: string | null
          status?: Database["public"]["Enums"]["matricula_status"]
          vendedor?: string | null
          vendedor_id?: string | null
          plataforma_email?: string | null
          plataforma_senha_cifrada?: string | null
        }
        Update: {
          aluno_id?: string
          boleto_cobranca?: string | null
          boleto_condicoes?: string | null
          boleto_primeira_parcela?: string | null
          boleto_ultima_parcela?: string | null
          certificado_chegou_em?: string | null
          certificado_solicitado_em?: string | null
          curso_id?: string
          habilitacao_id?: string | null
          data_conclusao?: string | null
          data_inicio?: string
          data_retirada_certificado?: string | null
          forma_pagamento?:
            | Database["public"]["Enums"]["forma_pagamento"]
            | null
          id?: string
          instituicao_certificadora?: string | null
          instituicao_id?: string | null
          liberacao_login?: string | null
          nivelamento?: boolean
          periodo_plataforma_meses?: number | null
          polo_id?: string | null
          prazo_max_conclusao?: string | null
          prazo_min_conclusao?: string | null
          preco?: number | null
          provas?: Database["public"]["Enums"]["modalidade_prova"] | null
          prova_unica?: boolean
          data_prova?: string | null
          retirada_agendada?: string | null
          status?: Database["public"]["Enums"]["matricula_status"]
          vendedor?: string | null
          vendedor_id?: string | null
          plataforma_email?: string | null
          plataforma_senha_cifrada?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matriculas_habilitacao_fkey"
            columns: ["habilitacao_id", "curso_id"]
            isOneToOne: false
            referencedRelation: "habilitacoes"
            referencedColumns: ["id", "curso_id"]
          },
          {
            foreignKeyName: "matriculas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_instituicao_id_fkey"
            columns: ["instituicao_id"]
            isOneToOne: false
            referencedRelation: "instituicoes_certificadoras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "vendedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_polo_id_fkey"
            columns: ["polo_id"]
            isOneToOne: false
            referencedRelation: "polos"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacao_preferencias: {
        Row: { ativo: boolean; tipo: string; usuario_id: string }
        Insert: { ativo: boolean; tipo: string; usuario_id?: string }
        Update: { ativo?: boolean; tipo?: string; usuario_id?: string }
        Relationships: []
      }
      origens: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          pai_id: string | null
          pede_nome: boolean
        }
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          pai_id?: string | null
          pede_nome?: boolean
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          pai_id?: string | null
          pede_nome?: boolean
        }
        Relationships: []
      }
      pagamentos: {
        Row: {
          aluno_id: string
          cobranca: string | null
          criado_em: string
          forma: Database["public"]["Enums"]["forma_pagamento"]
          id: string
          parcelas: number
          primeiro_vencimento: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          cobranca?: string | null
          criado_em?: string
          forma: Database["public"]["Enums"]["forma_pagamento"]
          id?: string
          parcelas?: number
          primeiro_vencimento?: string | null
          valor: number
        }
        Update: {
          aluno_id?: string
          cobranca?: string | null
          criado_em?: string
          forma?: Database["public"]["Enums"]["forma_pagamento"]
          id?: string
          parcelas?: number
          primeiro_vencimento?: string | null
          valor?: number
        }
        Relationships: []
      }
      perfis: {
        Row: {
          ativo: boolean
          criado_em: string
          foto_path: string | null
          id: string
          nome: string
          tour_visto_em: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          foto_path?: string | null
          id: string
          nome: string
          tour_visto_em?: string | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          foto_path?: string | null
          id?: string
          nome?: string
          tour_visto_em?: string | null
        }
        Relationships: []
      }
      plataformas: {
        Row: {
          id: string
          nome: string
          link: string | null
          email: string | null
          senha_cifrada: string | null
          dois_fatores: boolean
          observacao: string | null
          suporte_email: string | null
          suporte_whatsapp: string | null
          foto_path: string | null
          criado_por: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          nome: string
          link?: string | null
          email?: string | null
          senha_cifrada?: string | null
          dois_fatores?: boolean
          observacao?: string | null
          suporte_email?: string | null
          suporte_whatsapp?: string | null
          foto_path?: string | null
          criado_por?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: {
          id?: string
          nome?: string
          link?: string | null
          email?: string | null
          senha_cifrada?: string | null
          dois_fatores?: boolean
          observacao?: string | null
          suporte_email?: string | null
          suporte_whatsapp?: string | null
          foto_path?: string | null
          criado_por?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "plataformas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      polos: {
        Row: {
          ativo: boolean
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
        }
        Relationships: []
      }
      push_envios: {
        Row: {
          aparelhos: number
          atrasados: number | null
          criado_em: string
          dia: string
          falhas: number
          id: number
          novos: number | null
          tipo: string
          usuario_id: string
        }
        Insert: {
          aparelhos?: number
          atrasados?: number | null
          criado_em?: string
          dia: string
          falhas?: number
          id?: never
          novos?: number | null
          tipo: string
          usuario_id: string
        }
        Update: {
          aparelhos?: number
          atrasados?: number | null
          criado_em?: string
          dia?: string
          falhas?: number
          id?: never
          novos?: number | null
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_envios_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      push_inscricoes: {
        Row: {
          aparelho: string | null
          auth: string
          criado_em: string
          endpoint: string
          id: string
          p256dh: string
          ultimo_envio_em: string | null
          usuario_id: string
        }
        Insert: {
          aparelho?: string | null
          auth: string
          criado_em?: string
          endpoint: string
          id?: string
          p256dh: string
          ultimo_envio_em?: string | null
          usuario_id?: string
        }
        Update: {
          aparelho?: string | null
          auth?: string
          criado_em?: string
          endpoint?: string
          id?: string
          p256dh?: string
          ultimo_envio_em?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_inscricoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorios: {
        Row: {
          id: number
          criado_em: string
          mes: string
          ok: boolean
          arquivo_id: string | null
          nome: string | null
          erro: string | null
          origem: string
        }
        Insert: {
          id?: never
          criado_em?: string
          mes: string
          ok: boolean
          arquivo_id?: string | null
          nome?: string | null
          erro?: string | null
          origem: string
        }
        Update: {
          id?: never
          criado_em?: string
          mes?: string
          ok?: boolean
          arquivo_id?: string | null
          nome?: string | null
          erro?: string | null
          origem?: string
        }
        Relationships: []
      }
      tarefas_feitas: {
        Row: {
          aluno_id: string
          aviso_desde: string | null
          chave: string
          detalhe: string | null
          feito_em: string
          id: string
          matricula_id: string | null
          tipo: string
          titulo: string
          usuario_id: string
          whatsapp: boolean
        }
        Insert: {
          aluno_id: string
          aviso_desde?: string | null
          chave: string
          detalhe?: string | null
          feito_em?: string
          id?: string
          matricula_id?: string | null
          tipo: string
          titulo: string
          usuario_id?: string
          whatsapp?: boolean
        }
        Update: {
          aluno_id?: string
          aviso_desde?: string | null
          chave?: string
          detalhe?: string | null
          feito_em?: string
          id?: string
          matricula_id?: string | null
          tipo?: string
          titulo?: string
          usuario_id?: string
          whatsapp?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tarefas_feitas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_feitas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_documento: {
        Row: {
          curso_id: string | null
          id: string
          nome: string
          obrigatorio: boolean
          papel: string | null
        }
        ComputedFields: never
        Insert: {
          curso_id?: string | null
          id?: string
          nome: string
          obrigatorio?: boolean
          papel?: string | null
        }
        Update: {
          curso_id?: string | null
          id?: string
          nome?: string
          obrigatorio?: boolean
          papel?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tipos_documento_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
        ]
      }
      vendedores: {
        Row: {
          ativo: boolean
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
        }
        Relationships: []
      }
    }
    Views: {
      pendencias: {
        Row: {
          aluno_id: string | null
          documento: string | null
          exigencia_id: string | null
          matricula_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "matriculas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      adicionar_matriculas: {
        Args: { alvo: string; aluno: Json; matricula: Json; pagamentos: Json }
        Returns: string
      }
      painel_dashboard: {
        Args: { ate?: string; de?: string; polo?: string }
        Returns: Json
      }
      excluir_aluno: {
        Args: { aluno: string; senha: string }
        Returns: Json
      }
      cadastrar_aluno:
        | { Args: { aluno: Json; matricula: Json }; Returns: string }
        | { Args: { aluno: Json; matricula: Json; pagamentos: Json }; Returns: string }
      usuario_ativo: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      documento_status: "pendente" | "enviado" | "conferido"
      forma_pagamento: "credito" | "debito" | "pix" | "boleto" | "dinheiro"
      matricula_status:
        | "matriculado"
        | "em_curso"
        | "concluido"
        | "certificado_retirado"
        | "trancado"
        | "cancelado"
        | "abandono"
      modalidade_prova: "online" | "presencial"
      pasta_status: "pendente" | "criada" | "erro"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      documento_status: ["pendente", "enviado", "conferido"],
      forma_pagamento: ["credito", "debito", "pix", "boleto", "dinheiro"],
      matricula_status: [
        "matriculado",
        "em_curso",
        "concluido",
        "certificado_retirado",
        "trancado",
        "cancelado",
        "abandono",
      ],
      modalidade_prova: ["online", "presencial"],
      pasta_status: ["pendente", "criada", "erro"],
    },
  },
} as const

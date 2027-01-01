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
          cep: string | null
          cidade: string | null
          cidade_ibge: number | null
          como_conheceu: string | null
          consentimento_marketing_em: string | null
          cpf: string
          criado_em: string
          drive_folder_id: string | null
          email: string | null
          escolaridade: string | null
          extras: NonNullable<Json>
          ficha_drive_id: string | null
          foto_drive_id: string | null
          genero: string | null
          id: string
          indicado_por_id: string | null
          interesse_outro_curso: string | null
          matricula_numero: number
          nascimento: string
          nome: string
          observacao: string | null
          origem_detalhe_id: string | null
          origem_id: string | null
          origem_indicacao: string | null
          pagamento_observacao: string | null
          pasta_status: Database["public"]["Enums"]["pasta_status"]
          telefone: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cidade_ibge?: number | null
          como_conheceu?: string | null
          consentimento_marketing_em?: string | null
          cpf: string
          criado_em?: string
          drive_folder_id?: string | null
          email?: string | null
          escolaridade?: string | null
          extras?: NonNullable<Json>
          ficha_drive_id?: string | null
          foto_drive_id?: string | null
          genero?: string | null
          id?: string
          indicado_por_id?: string | null
          interesse_outro_curso?: string | null
          matricula_numero?: never
          nascimento: string
          nome: string
          observacao?: string | null
          origem_detalhe_id?: string | null
          origem_id?: string | null
          origem_indicacao?: string | null
          pagamento_observacao?: string | null
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          atualizado_em?: string
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cidade_ibge?: number | null
          como_conheceu?: string | null
          consentimento_marketing_em?: string | null
          cpf?: string
          criado_em?: string
          drive_folder_id?: string | null
          email?: string | null
          escolaridade?: string | null
          extras?: NonNullable<Json>
          ficha_drive_id?: string | null
          foto_drive_id?: string | null
          genero?: string | null
          id?: string
          indicado_por_id?: string | null
          interesse_outro_curso?: string | null
          matricula_numero?: never
          nascimento?: string
          nome?: string
          observacao?: string | null
          origem_detalhe_id?: string | null
          origem_id?: string | null
          origem_indicacao?: string | null
          pagamento_observacao?: string | null
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
          uf?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alunos_indicado_por_id_fkey"
            columns: ["indicado_por_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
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
        ]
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
        ComputedFields: never
        Insert: {
          arquivo_id?: string | null
          criado_em?: string
          erro?: string | null
          id?: never
          linhas?: number | null
          nome?: string | null
          ok: boolean
          origem: string
        }
        Update: {
          arquivo_id?: string | null
          criado_em?: string
          erro?: string | null
          id?: never
          linhas?: number | null
          nome?: string | null
          ok?: boolean
          origem?: string
        }
        Relationships: []
      }
      categorias_despesa: {
        Row: {
          aquisicao: boolean
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          aquisicao?: boolean
          id?: string
          nome: string
        }
        Update: {
          aquisicao?: boolean
          id?: string
          nome?: string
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
      despesas: {
        Row: {
          atualizado_em: string
          categoria_id: string
          comprovante_path: string | null
          criado_em: string
          criado_por: string | null
          descricao: string
          fixa_id: string | null
          id: string
          observacao: string | null
          pago_em: string | null
          polo_id: string | null
          valor: number
          valor_previsto: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria_id: string
          comprovante_path?: string | null
          criado_em?: string
          criado_por?: string | null
          descricao: string
          fixa_id?: string | null
          id?: string
          observacao?: string | null
          pago_em?: string | null
          polo_id?: string | null
          valor: number
          valor_previsto: number
          vencimento: string
        }
        Update: {
          atualizado_em?: string
          categoria_id?: string
          comprovante_path?: string | null
          criado_em?: string
          criado_por?: string | null
          descricao?: string
          fixa_id?: string | null
          id?: string
          observacao?: string | null
          pago_em?: string | null
          polo_id?: string | null
          valor?: number
          valor_previsto?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "despesas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_despesa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_fixa_id_fkey"
            columns: ["fixa_id"]
            isOneToOne: false
            referencedRelation: "despesas_fixas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_polo_id_fkey"
            columns: ["polo_id"]
            isOneToOne: false
            referencedRelation: "polos"
            referencedColumns: ["id"]
          },
        ]
      }
      despesas_fixas: {
        Row: {
          ativa: boolean
          categoria_id: string
          criado_em: string
          criado_por: string | null
          descricao: string
          dia: number
          gerado_ate: string
          id: string
          polo_id: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          categoria_id: string
          criado_em?: string
          criado_por?: string | null
          descricao: string
          dia: number
          gerado_ate: string
          id?: string
          polo_id?: string | null
          valor: number
        }
        Update: {
          ativa?: boolean
          categoria_id?: string
          criado_em?: string
          criado_por?: string | null
          descricao?: string
          dia?: number
          gerado_ate?: string
          id?: string
          polo_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "despesas_fixas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias_despesa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_fixas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "despesas_fixas_polo_id_fkey"
            columns: ["polo_id"]
            isOneToOne: false
            referencedRelation: "polos"
            referencedColumns: ["id"]
          },
        ]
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
          aluno_id: string
          contatado_em: string
          contatado_por: string
          id: number
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          contatado_em?: string
          contatado_por?: string
          id?: never
        }
        Update: {
          aluno_id?: string
          contatado_em?: string
          contatado_por?: string
          id?: never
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
        Row: {
          curso_id: string
          exigencia_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          curso_id: string
          exigencia_id: string
          id?: string
        }
        Update: {
          curso_id?: string
          exigencia_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exigencia_cursos_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exigencia_cursos_exigencia_id_fkey"
            columns: ["exigencia_id"]
            isOneToOne: false
            referencedRelation: "exigencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exigencia_cursos_exigencia_id_fkey"
            columns: ["exigencia_id"]
            isOneToOne: false
            referencedRelation: "pendencias"
            referencedColumns: ["exigencia_id"]
          },
        ]
      }
      exigencia_documentos: {
        Row: {
          exigencia_id: string
          id: string
          tipo_id: string
        }
        ComputedFields: never
        Insert: {
          exigencia_id: string
          id?: string
          tipo_id: string
        }
        Update: {
          exigencia_id?: string
          id?: string
          tipo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exigencia_documentos_exigencia_id_fkey"
            columns: ["exigencia_id"]
            isOneToOne: false
            referencedRelation: "exigencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exigencia_documentos_exigencia_id_fkey"
            columns: ["exigencia_id"]
            isOneToOne: false
            referencedRelation: "pendencias"
            referencedColumns: ["exigencia_id"]
          },
          {
            foreignKeyName: "exigencia_documentos_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "tipos_documento"
            referencedColumns: ["id"]
          },
        ]
      }
      exigencias: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          nome: string
          todos_cursos: boolean
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome: string
          todos_cursos?: boolean
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome?: string
          todos_cursos?: boolean
        }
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
          {
            foreignKeyName: "fotos_entrega_matricula_id_aluno_id_fkey"
            columns: ["matricula_id", "aluno_id"]
            isOneToOne: false
            referencedRelation: "matriculas"
            referencedColumns: ["id", "aluno_id"]
          },
          {
            foreignKeyName: "fotos_entrega_matricula_id_aluno_id_fkey"
            columns: ["matricula_id", "aluno_id"]
            isOneToOne: false
            referencedRelation: "pendencias"
            referencedColumns: ["matricula_id", "aluno_id"]
          },
        ]
      }
      habilitacoes: {
        Row: {
          ativo: boolean
          curso_id: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          curso_id: string
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean
          curso_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "habilitacoes_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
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
          aluno_id: string | null
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          curso_id: string | null
          etapa_em: string
          ex_aluno_id: string | null
          id: string
          indicado_por_id: string | null
          motivo: string | null
          motivo_id: string | null
          nome: string
          observacao: string | null
          origem_detalhe_id: string | null
          origem_id: string | null
          origem_indicacao: string | null
          polo_id: string | null
          proposta_formas: string[]
          proposta_parcelas: number | null
          proposta_valor_parcela: number | null
          retorno_em: string | null
          situacao: string
          telefone: string | null
          ultimo_contato_em: string
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          curso_id?: string | null
          etapa_em?: string
          ex_aluno_id?: string | null
          id?: string
          indicado_por_id?: string | null
          motivo?: string | null
          motivo_id?: string | null
          nome: string
          observacao?: string | null
          origem_detalhe_id?: string | null
          origem_id?: string | null
          origem_indicacao?: string | null
          polo_id?: string | null
          proposta_formas?: string[]
          proposta_parcelas?: number | null
          proposta_valor_parcela?: number | null
          retorno_em?: string | null
          situacao?: string
          telefone?: string | null
          ultimo_contato_em?: string
          vendedor_id?: string | null
        }
        Update: {
          aluno_id?: string | null
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          curso_id?: string | null
          etapa_em?: string
          ex_aluno_id?: string | null
          id?: string
          indicado_por_id?: string | null
          motivo?: string | null
          motivo_id?: string | null
          nome?: string
          observacao?: string | null
          origem_detalhe_id?: string | null
          origem_id?: string | null
          origem_indicacao?: string | null
          polo_id?: string | null
          proposta_formas?: string[]
          proposta_parcelas?: number | null
          proposta_valor_parcela?: number | null
          retorno_em?: string | null
          situacao?: string
          telefone?: string | null
          ultimo_contato_em?: string
          vendedor_id?: string | null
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
            foreignKeyName: "interessados_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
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
            foreignKeyName: "interessados_ex_aluno_id_fkey"
            columns: ["ex_aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_indicado_por_id_fkey"
            columns: ["indicado_por_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_motivo_id_fkey"
            columns: ["motivo_id"]
            isOneToOne: false
            referencedRelation: "motivos_desistencia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_origem_detalhe_fkey"
            columns: ["origem_detalhe_id", "origem_id"]
            isOneToOne: false
            referencedRelation: "origens"
            referencedColumns: ["id", "pai_id"]
          },
          {
            foreignKeyName: "interessados_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "origens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_polo_id_fkey"
            columns: ["polo_id"]
            isOneToOne: false
            referencedRelation: "polos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interessados_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_historico: {
        Row: {
          criado_em: string
          criado_por: string | null
          id: number
          interessado_id: string
          texto: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          id?: never
          interessado_id: string
          texto: string
          tipo: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          id?: never
          interessado_id?: string
          texto?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_historico_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_historico_interessado_id_fkey"
            columns: ["interessado_id"]
            isOneToOne: false
            referencedRelation: "interessados"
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
        ComputedFields: never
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
          cancelado_em: string | null
          certificado_chegou_em: string | null
          certificado_solicitado_em: string | null
          curso_id: string
          data_conclusao: string | null
          data_inicio: string
          data_prova: string | null
          data_retirada_certificado: string | null
          forma_pagamento: Database["public"]["Enums"]["forma_pagamento"] | null
          habilitacao_id: string | null
          id: string
          instituicao_certificadora: string | null
          instituicao_id: string | null
          liberacao_login: string | null
          nivelamento: boolean
          periodo_plataforma_meses: number | null
          plataforma_email: string | null
          plataforma_senha_cifrada: string | null
          polo_id: string | null
          prazo_max_conclusao: string | null
          prazo_min_conclusao: string | null
          preco: number | null
          prova_unica: boolean
          provas: Database["public"]["Enums"]["modalidade_prova"] | null
          retirada_agendada: string | null
          status: Database["public"]["Enums"]["matricula_status"]
          vendedor: string | null
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          boleto_cobranca?: string | null
          boleto_condicoes?: string | null
          boleto_primeira_parcela?: string | null
          boleto_ultima_parcela?: string | null
          cancelado_em?: string | null
          certificado_chegou_em?: string | null
          certificado_solicitado_em?: string | null
          curso_id: string
          data_conclusao?: string | null
          data_inicio?: string
          data_prova?: string | null
          data_retirada_certificado?: string | null
          forma_pagamento?:
            | Database["public"]["Enums"]["forma_pagamento"]
            | null
          habilitacao_id?: string | null
          id?: string
          instituicao_certificadora?: string | null
          instituicao_id?: string | null
          liberacao_login?: string | null
          nivelamento?: boolean
          periodo_plataforma_meses?: number | null
          plataforma_email?: string | null
          plataforma_senha_cifrada?: string | null
          polo_id?: string | null
          prazo_max_conclusao?: string | null
          prazo_min_conclusao?: string | null
          preco?: number | null
          prova_unica?: boolean
          provas?: Database["public"]["Enums"]["modalidade_prova"] | null
          retirada_agendada?: string | null
          status?: Database["public"]["Enums"]["matricula_status"]
          vendedor?: string | null
          vendedor_id?: string | null
        }
        Update: {
          aluno_id?: string
          boleto_cobranca?: string | null
          boleto_condicoes?: string | null
          boleto_primeira_parcela?: string | null
          boleto_ultima_parcela?: string | null
          cancelado_em?: string | null
          certificado_chegou_em?: string | null
          certificado_solicitado_em?: string | null
          curso_id?: string
          data_conclusao?: string | null
          data_inicio?: string
          data_prova?: string | null
          data_retirada_certificado?: string | null
          forma_pagamento?:
            | Database["public"]["Enums"]["forma_pagamento"]
            | null
          habilitacao_id?: string | null
          id?: string
          instituicao_certificadora?: string | null
          instituicao_id?: string | null
          liberacao_login?: string | null
          nivelamento?: boolean
          periodo_plataforma_meses?: number | null
          plataforma_email?: string | null
          plataforma_senha_cifrada?: string | null
          polo_id?: string | null
          prazo_max_conclusao?: string | null
          prazo_min_conclusao?: string | null
          preco?: number | null
          prova_unica?: boolean
          provas?: Database["public"]["Enums"]["modalidade_prova"] | null
          retirada_agendada?: string | null
          status?: Database["public"]["Enums"]["matricula_status"]
          vendedor?: string | null
          vendedor_id?: string | null
        }
        Relationships: [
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
            foreignKeyName: "matriculas_habilitacao_fkey"
            columns: ["habilitacao_id", "curso_id"]
            isOneToOne: false
            referencedRelation: "habilitacoes"
            referencedColumns: ["id", "curso_id"]
          },
          {
            foreignKeyName: "matriculas_instituicao_id_fkey"
            columns: ["instituicao_id"]
            isOneToOne: false
            referencedRelation: "instituicoes_certificadoras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_polo_id_fkey"
            columns: ["polo_id"]
            isOneToOne: false
            referencedRelation: "polos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens_leads: {
        Row: {
          chave: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          texto: string
        }
        Update: {
          chave?: string
          texto?: string
        }
        Relationships: []
      }
      motivos_desistencia: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          pede_texto: boolean
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          pede_texto?: boolean
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          pede_texto?: boolean
        }
        Relationships: []
      }
      notificacao_preferencias: {
        Row: {
          ativo: boolean
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativo: boolean
          tipo: string
          usuario_id?: string
        }
        Update: {
          ativo?: boolean
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacao_preferencias_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      origens: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          pai_id: string | null
          pede_nome: boolean
        }
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "origens_pai_id_fkey"
            columns: ["pai_id"]
            isOneToOne: false
            referencedRelation: "origens"
            referencedColumns: ["id"]
          },
        ]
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
          montar_parcelas: undefined | null
        }
        ComputedFields: "montar_parcelas"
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
        Relationships: [
          {
            foreignKeyName: "pagamentos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      parcelas: {
        Row: {
          aluno_id: string
          asaas_id: string | null
          asaas_link: string | null
          conferir: boolean
          id: string
          numero: number
          pagamento_id: string
          pago_em: string | null
          tarifa: number | null
          taxa: number | null
          valor: number
          valor_liquido: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          asaas_id?: string | null
          asaas_link?: string | null
          conferir?: boolean
          id?: string
          numero: number
          pagamento_id: string
          pago_em?: string | null
          tarifa?: number | null
          taxa?: number | null
          valor: number
          valor_liquido?: never
          vencimento?: string | null
        }
        Update: {
          aluno_id?: string
          asaas_id?: string | null
          asaas_link?: string | null
          conferir?: boolean
          id?: string
          numero?: number
          pagamento_id?: string
          pago_em?: string | null
          tarifa?: number | null
          taxa?: number | null
          valor?: number
          valor_liquido?: never
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parcelas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcelas_pagamento_id_fkey"
            columns: ["pagamento_id"]
            isOneToOne: false
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
        ]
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
      placas: {
        Row: {
          atualizado_em: string
          cidade: string
          criado_em: string
          criado_por: string | null
          endereco: string | null
          id: string
          latitude: number
          longitude: number
          nome: string
          observacao: string | null
          origem_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cidade: string
          criado_em?: string
          criado_por?: string | null
          endereco?: string | null
          id?: string
          latitude: number
          longitude: number
          nome: string
          observacao?: string | null
          origem_id?: string | null
        }
        Update: {
          atualizado_em?: string
          cidade?: string
          criado_em?: string
          criado_por?: string | null
          endereco?: string | null
          id?: string
          latitude?: number
          longitude?: number
          nome?: string
          observacao?: string | null
          origem_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "placas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placas_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: true
            referencedRelation: "origens"
            referencedColumns: ["id"]
          },
        ]
      }
      plataformas: {
        Row: {
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          dois_fatores: boolean
          email: string | null
          foto_path: string | null
          id: string
          link: string | null
          nome: string
          observacao: string | null
          senha_cifrada: string | null
          suporte_email: string | null
          suporte_whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          dois_fatores?: boolean
          email?: string | null
          foto_path?: string | null
          id?: string
          link?: string | null
          nome: string
          observacao?: string | null
          senha_cifrada?: string | null
          suporte_email?: string | null
          suporte_whatsapp?: string | null
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          dois_fatores?: boolean
          email?: string | null
          foto_path?: string | null
          id?: string
          link?: string | null
          nome?: string
          observacao?: string | null
          senha_cifrada?: string | null
          suporte_email?: string | null
          suporte_whatsapp?: string | null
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
        ComputedFields: never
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
        ComputedFields: never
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
          arquivo_id: string | null
          criado_em: string
          erro: string | null
          id: number
          mes: string
          nome: string | null
          ok: boolean
          origem: string
        }
        ComputedFields: never
        Insert: {
          arquivo_id?: string | null
          criado_em?: string
          erro?: string | null
          id?: never
          mes: string
          nome?: string | null
          ok: boolean
          origem: string
        }
        Update: {
          arquivo_id?: string | null
          criado_em?: string
          erro?: string | null
          id?: never
          mes?: string
          nome?: string | null
          ok?: boolean
          origem?: string
        }
        Relationships: []
      }
      repasse_valores: {
        Row: {
          curso_id: string
          id: string
          instituicao_id: string
          prova_unica: boolean
          valor: number
        }
        ComputedFields: never
        Insert: {
          curso_id: string
          id?: string
          instituicao_id: string
          prova_unica?: boolean
          valor: number
        }
        Update: {
          curso_id?: string
          id?: string
          instituicao_id?: string
          prova_unica?: boolean
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "repasse_valores_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasse_valores_instituicao_id_fkey"
            columns: ["instituicao_id"]
            isOneToOne: false
            referencedRelation: "instituicoes_certificadoras"
            referencedColumns: ["id"]
          },
        ]
      }
      repasses: {
        Row: {
          devolvido: boolean
          matricula_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          devolvido?: boolean
          matricula_id: string
          valor?: number | null
        }
        Update: {
          devolvido?: boolean
          matricula_id?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "repasses_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: true
            referencedRelation: "matriculas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasses_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: true
            referencedRelation: "pendencias"
            referencedColumns: ["matricula_id"]
          },
        ]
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
        ComputedFields: never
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
            foreignKeyName: "tarefas_feitas_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: false
            referencedRelation: "matriculas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_feitas_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: false
            referencedRelation: "pendencias"
            referencedColumns: ["matricula_id"]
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
      taxas_cartao: {
        Row: {
          forma: Database["public"]["Enums"]["forma_pagamento"]
          parcelas: number
          taxa: number | null
        }
        ComputedFields: never
        Insert: {
          forma: Database["public"]["Enums"]["forma_pagamento"]
          parcelas: number
          taxa?: number | null
        }
        Update: {
          forma?: Database["public"]["Enums"]["forma_pagamento"]
          parcelas?: number
          taxa?: number | null
        }
        Relationships: []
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
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          usuario_id?: string | null
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendedores_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      alunos_por_opcao: {
        Row: {
          alunos: number | null
          origem_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      parcelas_lista: {
        Row: {
          aluno_id: string | null
          asaas_id: string | null
          asaas_link: string | null
          forma: Database["public"]["Enums"]["forma_pagamento"] | null
          id: string | null
          matricula_numero: number | null
          nome: string | null
          numero: number | null
          pago_em: string | null
          situacao: string | null
          taxa: number | null
          telefone: string | null
          total: number | null
          valor: number | null
          valor_liquido: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "parcelas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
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
        Args: { aluno: Json; alvo: string; matricula: Json; pagamentos: Json }
        Returns: string
      }
      aplicar_asaas: { Args: { itens: Json }; Returns: number }
      cadastrar_aluno:
        | { Args: { aluno: Json; matricula: Json }; Returns: string }
        | {
            Args: { aluno: Json; matricula: Json; pagamentos: Json }
            Returns: string
          }
      calcular_repasses: {
        Args: {
          p_aluno: string
          p_inicio: string
          p_instituicao: string
          p_prova_unica: boolean
          so_vazios: boolean
        }
        Returns: undefined
      }
      criar_lead_ex_aluno: { Args: { p_aluno: string }; Returns: undefined }
      definir_segredo_push: { Args: { valor: string }; Returns: undefined }
      dia_no_mes: { Args: { dia: number; mes: string }; Returns: string }
      excluir_aluno: { Args: { aluno: string; senha: string }; Returns: Json }
      excluir_despesa: {
        Args: { alvo: string; proximas?: boolean }
        Returns: undefined
      }
      gerar_despesas_fixas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      hoje_br: { Args: Record<PropertyKey, never>; Returns: string }
      marcar_parcelas_pagas: {
        Args: { em?: string; ids: string[] }
        Returns: number
      }
      metricas_financeiro: { Args: { ate: string; de: string }; Returns: Json }
      montar_parcelas: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["pagamentos"]["Row"],
            Database["public"]["Tables"]["pagamentos"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      nivel_curso: { Args: { nome: string }; Returns: number }
      painel_dashboard: {
        Args: { ate?: string; de?: string; polo?: string }
        Returns: Json
      }
      resumo_financeiro: { Args: { mes: string }; Returns: Json }
      salvar_despesa: {
        Args: {
          alvo?: string
          dados: Json
          proximas?: boolean
          repetir?: boolean
        }
        Returns: string
      }
      salvar_repasse_valores: {
        Args: { instituicao: string; itens: Json }
        Returns: undefined
      }
      salvar_taxas_cartao: { Args: { taxas: Json }; Returns: undefined }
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

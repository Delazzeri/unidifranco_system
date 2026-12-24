// PROVISÓRIO: escrito à mão a partir de supabase/migrations/*_inicial.sql,
// no formato do gerador do Supabase. Substituir pelos tipos gerados com
// `npm run db:types` assim que a migration estiver aplicada no projeto.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      alunos: {
        Row: {
          bairro: string | null
          cidade: string | null
          como_conheceu: string | null
          consentimento_marketing_em: string | null
          cpf: string
          criado_em: string
          drive_folder_id: string | null
          email: string | null
          escolaridade: string | null
          extras: Json
          foto_drive_id: string | null
          genero: string | null
          id: string
          matricula_numero: number
          nascimento: string
          nome: string
          pasta_status: Database["public"]["Enums"]["pasta_status"]
          telefone: string | null
          atualizado_em: string
        }
        Insert: {
          bairro?: string | null
          cidade?: string | null
          como_conheceu?: string | null
          consentimento_marketing_em?: string | null
          cpf: string
          criado_em?: string
          drive_folder_id?: string | null
          email?: string | null
          escolaridade?: string | null
          extras?: Json
          foto_drive_id?: string | null
          genero?: string | null
          id?: string
          matricula_numero?: never
          nascimento: string
          nome: string
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
          atualizado_em?: string
        }
        Update: {
          bairro?: string | null
          cidade?: string | null
          como_conheceu?: string | null
          consentimento_marketing_em?: string | null
          cpf?: string
          criado_em?: string
          drive_folder_id?: string | null
          email?: string | null
          escolaridade?: string | null
          extras?: Json
          foto_drive_id?: string | null
          genero?: string | null
          id?: string
          matricula_numero?: never
          nascimento?: string
          nome?: string
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
          atualizado_em?: string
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
            foreignKeyName: "documentos_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "tipos_documento"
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
        Insert: never
        Update: never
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
      matriculas: {
        Row: {
          aluno_id: string
          curso_id: string
          data_conclusao: string | null
          data_inicio: string
          data_retirada_certificado: string | null
          id: string
          status: Database["public"]["Enums"]["matricula_status"]
        }
        Insert: {
          aluno_id: string
          curso_id: string
          data_conclusao?: string | null
          data_inicio?: string
          data_retirada_certificado?: string | null
          id?: string
          status?: Database["public"]["Enums"]["matricula_status"]
        }
        Update: {
          aluno_id?: string
          curso_id?: string
          data_conclusao?: string | null
          data_inicio?: string
          data_retirada_certificado?: string | null
          id?: string
          status?: Database["public"]["Enums"]["matricula_status"]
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
        ]
      }
      perfis: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          nome: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      tipos_documento: {
        Row: {
          curso_id: string | null
          id: string
          nome: string
          obrigatorio: boolean
        }
        Insert: {
          curso_id?: string | null
          id?: string
          nome: string
          obrigatorio?: boolean
        }
        Update: {
          curso_id?: string | null
          id?: string
          nome?: string
          obrigatorio?: boolean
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
    }
    Views: {
      pendencias: {
        Row: {
          aluno_id: string | null
          documento: string | null
          matricula_id: string | null
          tipo_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      usuario_ativo: { Args: never; Returns: boolean }
    }
    Enums: {
      documento_status: "pendente" | "enviado" | "conferido"
      matricula_status:
        | "matriculado"
        | "em_curso"
        | "concluido"
        | "certificado_retirado"
        | "trancado"
        | "cancelado"
      pasta_status: "pendente" | "criada" | "erro"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> =
  PublicSchema["Enums"][T]

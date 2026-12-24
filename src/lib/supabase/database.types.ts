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
      alunos: {
        Row: {
          atualizado_em: string
          bairro: string | null
          cidade: string | null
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
          matricula_numero: number
          nascimento: string
          nome: string
          pasta_status: Database["public"]["Enums"]["pasta_status"]
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          bairro?: string | null
          cidade?: string | null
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
          matricula_numero?: never
          nascimento: string
          nome: string
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
        }
        Update: {
          atualizado_em?: string
          bairro?: string | null
          cidade?: string | null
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
          matricula_numero?: never
          nascimento?: string
          nome?: string
          pasta_status?: Database["public"]["Enums"]["pasta_status"]
          telefone?: string | null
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
            referencedRelation: "pendencias"
            referencedColumns: ["tipo_id"]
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
        ComputedFields: never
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
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id: string
          nome: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      tipos_documento: {
        Row: {
          curso_id: string | null
          id: string
          nome: string
          obrigatorio: boolean
        }
        ComputedFields: never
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
      usuario_ativo: { Args: Record<PropertyKey, never>; Returns: boolean }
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
      matricula_status: [
        "matriculado",
        "em_curso",
        "concluido",
        "certificado_retirado",
        "trancado",
        "cancelado",
      ],
      pasta_status: ["pendente", "criada", "erro"],
    },
  },
} as const

// Leitura do contrato para preencher o cadastro. Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { lerContrato, camposAchados, totalDoContrato } from "../src/lib/contrato-ler.ts";
import { textoDoContrato } from "../src/lib/contrato-texto.ts";

// Como o pdfjs entrega o texto do PDF do modelo: rótulos partidos e alguns valores na linha de cima.
const PDF = `ORA DENOMINADO(A) ALUNO , NO QUAL OS DADOS ENCONTRAM-SE A SEGUIR:
Maria Fictícia da Silva D N : 3.7.1990
N OME
ESTADO CIVIL
CPF 123 456 789 09 casada
RG 1234567890 DATA EMISSÃO 1.1.2010 ÓRGÃO EMISSOR SSP/RS
NOME MÃE Joana Fictícia
Rua Exemplo
E ND
( ) APTO ( x ) CASA BAIRRO Vila Teste
M UNICÍPIO/ESTADO Cachoeirinha/RS CEP 94 900 000
TEL Celular/Whats 51. 99999 0000
maria.ficticia@exemplo.com
E-MAIL :
C URSO E SCOLHIDO ( ) EJA Fundamental ( ) EJA Fundamental e Médio ( x ) EJA Médio
PRAZO PREVISTO PARA CONCLUSÃO A DEPENDER DA DEDICAÇÃO DO(a) ALUNO(a): ( )MÍNIMO 30 dias – Prova Única
( x ) MÍNIMO 3 MESES ( ) MÍNIMO 6 MESES ( ) MÁXIMO 6 MESES ( x ) MÁXIMO 12 MESES ( ) MÁXIMO 18 MESES
( ) AULAS ONLINE ( ) PROVAS PRESENCIAL NO POLO UniDiFranco ( x ) PROVAS ONLINE
Instituto Exemplo
i NSTITUIÇÃO EDUCACIONAL PARCEIRA QUE MINISTRARÁ O CURSO e EMITIRÁ O CERTIFICADO DE CONCLUSÃO
P REÇO DO C URSO R$ 1.500,00
CONDIÇÕES:
( ) PAGTO NO CARTÃO DE CRÉDITO
xxxxxxxxx
CONDIÇÕES: entrada R$ 300, mais 6 x R$ 200,
( x ) PAGTO NO BOLETO
Data 1º Vencimento das parcelas no Boleto: 5 março 2027
DO OBJETO
Cláusula 1 – contato@unidifranco.com
Cachoeirinha/RS, 20 dezembro de 2026`;

test("contrato em PDF: dados do aluno, curso, prazos e pagamento", () => {
  const d = lerContrato(PDF);
  assert.equal(d.nome, "Maria Fictícia da Silva");
  assert.equal(d.nascimento, "1990-07-03");
  assert.equal(d.cpf, "12345678909");
  assert.equal(d.telefone, "51999990000");
  assert.equal(d.email, "maria.ficticia@exemplo.com");
  assert.equal(d.bairro, "Vila Teste");
  assert.equal(d.cidade, "Cachoeirinha");
  assert.equal(d.uf, "RS");
  assert.equal(d.cep, "94900000");
  assert.equal(d.curso, "medio");
  assert.equal(d.provaUnica, false);
  assert.equal(d.mesesMaximo, 12);
  assert.equal(d.provas, "online");
  assert.equal(d.forma, "boleto");
  assert.equal(d.condicoes, "entrada R$ 300, mais 6 x R$ 200");
  assert.equal(d.parcelas, 6);
  assert.equal(d.vencimento, "2027-03-05");
  assert.equal(d.dataContrato, "2026-12-20");
  assert.equal(totalDoContrato(d), 1500);
  assert.match(d.cabecalho, /Instituto Exemplo/);
  assert.equal(camposAchados(d), 8);
});

test("sem preço escrito, o total é entrada + parcelas; prova única marcada", () => {
  const d = lerContrato(
    PDF.replace("R$ 1.500,00", "").replace("( )MÍNIMO 30 dias", "( x )MÍNIMO 30 dias").replace("( x ) EJA Médio", "( ) EJA Médio").replace("( ) EJA Fundamental e", "( x ) EJA Fundamental e"),
  );
  assert.equal(totalDoContrato(d), 1500);
  assert.equal(d.provaUnica, true);
  assert.equal(d.curso, "medio_fundamental");
});

test("arquivo sem os dados (escaneado ou outro documento) não preenche nada", () => {
  assert.ok(camposAchados(lerContrato("")) < 3);
  assert.ok(camposAchados(lerContrato("Histórico escolar\nNota final 8,0")) < 3);
});

// Word (.docx) mínimo: um zip com word/document.xml em tabela, como no modelo.
function docx(xml) {
  const nome = Buffer.from("word/document.xml");
  const dados = deflateRawSync(Buffer.from(xml));
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(dados.length, 18);
  local.writeUInt32LE(xml.length, 22);
  local.writeUInt16LE(nome.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(dados.length, 20);
  central.writeUInt16LE(nome.length, 28);
  central.writeUInt32LE(0, 42);
  const inicioCentral = 30 + nome.length + dados.length;
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(1, 8);
  fim.writeUInt16LE(1, 10);
  fim.writeUInt32LE(46 + nome.length, 12);
  fim.writeUInt32LE(inicioCentral, 16);
  return Buffer.concat([local, nome, dados, central, nome, fim]);
}

const celula = (t) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
const linha = (...c) => `<w:tr>${c.map(celula).join("")}</w:tr>`;

test("contrato em Word (.docx): o texto sai das células da tabela", async () => {
  const xml = `<w:document><w:body><w:tbl>${[
    linha("NOME", "João Fictício Souza", "D N:", "15.10.1985"),
    linha("CPF", "987 654 321 00", "ESTADO CIVIL", "solteiro"),
    linha("( ) APTO", "( ) CASA", "BAIRRO", "Centro"),
    linha("MUNICÍPIO/ESTADO", "Gravataí/RS", "CEP", "94 000 000"),
    linha("TEL Celular/Whats", "51 98888 7777"),
    linha("E-MAIL:", "joao@exemplo.com"),
    linha("CURSO ESCOLHIDO", "( x ) EJA Fundamental", "( ) EJA Fundamental e Médio", "( ) EJA Médio"),
  ].join("")}</w:tbl><w:p><w:r><w:t>DO OBJETO</w:t></w:r></w:p></w:body></w:document>`;
  const arquivo = new File([docx(xml)], "contrato.docx");
  const d = lerContrato(await textoDoContrato(arquivo));
  assert.equal(d.nome, "João Fictício Souza");
  assert.equal(d.nascimento, "1985-10-15");
  assert.equal(d.cpf, "98765432100");
  assert.equal(d.cidade, "Gravataí");
  assert.equal(d.bairro, "Centro");
  assert.equal(d.telefone, "51988887777");
  assert.equal(d.email, "joao@exemplo.com");
  assert.equal(d.curso, "fundamental");
});

// Modelo antigo do contrato (como o pdfjs entrega): "NOME COMPLETO:", data com a letra o, cidade sem UF, "RS" no preço.
const ANTIGO = `LADO O(A) ALUNO(A) ORA DENOMINADO(A) ALUNO, NO QUAL OS DADOS ENCONTRAM-SE A SEGUIR:
D N: 15.o3.2004
N OME COMPLETO : CARLOS FICTÍCIO DOS ANJOS
CPF : 111.444.777-35 E STADO CIVIL: SOLTEIRO
N OME M ÃE: Ana Fictícia
B AIRRO : Jardim Teste
AP /CASA :
M UNICÍPIO : Gravataí
C EP: 94000-000
W HATS :( 51 ) 9 8888 7777
T EL Celular ( 51 ) 9 8888 7777
O UTRO Nº T EL ( 51 )
E -MAIL: carlos@exemplo.com
C URSO E SCOLHIDO : ( ) EJA Fundamental ( x ) EJA Fundamental e Médio ( ) EJA
Médio
O PÇÃO ESCOLHIDA : ( x ) EJA REGULAR 6 MESES ( ) EJA INTENSIVO
– PROVA ÚNICA em 30 dias
P REÇO DO C URSO : RS 1.200,00
C ONDIÇÕES DE P AGTO : pago no cartão de crédito, sem entrada
6 x R$ 200,00
CONCLUSÃO : Instituto Exemplo
DO OBJETO
Cláusula 1
Cachoeirinha , 18 de maio de 2025`;

test("modelo antigo do contrato", () => {
  const d = lerContrato(ANTIGO);
  assert.equal(d.nome, "CARLOS FICTÍCIO DOS ANJOS");
  assert.equal(d.nascimento, "2004-03-15");
  assert.equal(d.cpf, "11144477735");
  assert.equal(d.telefone, "51988887777");
  assert.equal(d.bairro, "Jardim Teste");
  assert.equal(d.cidade, "Gravataí");
  assert.equal(d.uf, null);
  assert.equal(d.cep, "94000000");
  assert.equal(d.curso, "medio_fundamental");
  assert.equal(d.provaUnica, false);
  assert.equal(d.mesesMaximo, 6);
  assert.equal(d.preco, 1200);
  assert.equal(d.forma, "credito");
  assert.equal(d.parcelas, 6);
  assert.equal(d.condicoes, "pago no cartão de crédito, sem entrada, 6 x R$ 200,00");
  assert.equal(d.dataContrato, "2025-05-18");
  assert.equal(camposAchados(d), 8);
});

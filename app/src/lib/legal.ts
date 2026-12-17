// Mudou o sentido do texto? Troque a versão: todo mundo aceita de novo no próximo acesso.
export const LEGAL_VERSION = "2026-12-07";

// Falta o CNPJ: incluir aqui assim que a empresa for registrada, antes de lançar.
export const LEGAL_OWNER   = "ZordIA";
export const LEGAL_CONTACT = "zord.ia20@gmail.com";

export type LegalDocId = "termos" | "privacidade" | "exclusao";

export interface LegalDoc {
  title: string;
  intro: string;
  sections: { title: string; items: string[] }[];
}

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  termos: {
    title: "Termos de uso",
    intro: "As regras para usar o TripFlow. Ao aceitar, você concorda com elas.",
    sections: [
      { title: "1. O que é o TripFlow", items: [
        "Um app para organizar viagens em grupo: roteiro, votação, gastos, fotos, mapa e assistente com inteligência artificial.",
        `O responsável pelo app é ${LEGAL_OWNER}.`,
      ] },
      { title: "2. Sua conta", items: [
        "Você precisa ter 18 anos ou mais e informar dados verdadeiros.",
        "A conta é pessoal. Cuide da sua senha e avise se notar um acesso estranho.",
        "Cada CPF pode ter uma conta só.",
      ] },
      { title: "3. O grupo da viagem", items: [
        "O que você coloca numa viagem (fotos, gastos, votos, roteiro) aparece para os membros dela.",
        "Quem organiza a viagem pode convidar pessoas, remover membros e apagar a viagem.",
        "Envie só conteúdo seu ou que você tenha autorização para compartilhar.",
      ] },
      { title: "4. Gastos e Pix", items: [
        "O app calcula a divisão e gera o código Pix. Ele não guarda nem movimenta dinheiro.",
        "O pagamento acontece no seu banco, direto para a outra pessoa. Confira nome e valor antes de pagar.",
      ] },
      { title: "5. Inteligência artificial, preços e horários", items: [
        "A IA pode errar. Confira as informações importantes antes de decidir.",
        "Preços de passagens, horários e endereços vêm de outros serviços e podem mudar.",
        "O TripFlow não vende passagens, hospedagem nem passeios.",
      ] },
      { title: "6. O que não pode", items: [
        "Usar o app para algo ilegal, ofender ou perseguir pessoas, acessar dados de outros ou atrapalhar o funcionamento do serviço.",
        "Contas que fizerem isso podem ser suspensas.",
      ] },
      { title: "7. Mudanças e encerramento", items: [
        "Se estes termos mudarem, o app mostra a nova versão e pede seu aceite.",
        "Você pode parar de usar quando quiser e excluir a conta em Perfil, aba Conta.",
        "Vale a lei brasileira, incluindo o Código de Defesa do Consumidor.",
      ] },
      { title: "8. Contato", items: [LEGAL_CONTACT] },
    ],
  },
  privacidade: {
    title: "Política de privacidade",
    intro: "Quais dados usamos, para quê e como você controla isso, conforme a LGPD (Lei 13.709/2018).",
    sections: [
      { title: "1. Quem cuida dos seus dados", items: [
        `Responsável: ${LEGAL_OWNER}.`,
        `Contato para assuntos de privacidade: ${LEGAL_CONTACT}.`,
      ] },
      { title: "2. O que usamos e para quê", items: [
        "Nome, e-mail e foto de perfil: criar sua conta e mostrar você ao grupo.",
        "CPF: opcional. Ajuda a evitar contas repetidas ou falsas. Outros membros não veem.",
        "Data de nascimento: confirmar que você tem 18 anos ou mais. Outros membros não veem.",
        "Telefone e e-mail de emergência: opcionais. Outros membros não veem.",
        "Chave Pix: opcional. Aparece para quem viaja com você, para o acerto de contas.",
        "Roteiro, votos, gastos e fotos: fazer a viagem funcionar para o grupo.",
      ] },
      { title: "3. Localização", items: [
        "Para compartilhar com o grupo, pedimos uma autorização separada. Depois, você liga quando quiser e escolhe por quanto tempo.",
        "Vai criptografada e só os membros da viagem conseguem ver.",
        "Você pode parar a qualquer momento no mapa, ou retirar a autorização em Perfil, aba Conta. Retirar apaga sua posição na hora.",
        "Se você tocar em usar minha localização ao criar uma viagem, uma posição aproximada vai para o serviço de mapas, só para achar sua cidade.",
      ] },
      { title: "4. Inteligência artificial", items: [
        "O que você manda ao assistente (textos, fotos, notas e documentos) e os dados da viagem necessários para responder vão para a OpenAI, nos Estados Unidos.",
        "Não envie documentos pessoais, senhas ou dados de cartão ao assistente.",
        "Quando você usa o microfone, o áudio pode ser processado pelo serviço de voz do seu navegador ou celular.",
      ] },
      { title: "5. Com quem compartilhamos", items: [
        "Com os membros das suas viagens, como explicado acima.",
        "Com serviços que fazem o app funcionar: Supabase (banco de dados e arquivos, em São Paulo), OpenAI (assistente), SerpApi (busca de voos e lugares), serviços de mapa e rotas, e Google, se você entrar com ele.",
        "Alguns desses serviços ficam fora do Brasil.",
        "Com autoridades, quando a lei obrigar.",
      ] },
      { title: "6. Novidades e ofertas", items: [
        "Só mandamos se você marcar a opção. Ela é separada e não é necessária para usar o app.",
        "Se você autorizar, guardamos seu nome e e-mail para esse contato mesmo depois de excluir a conta, até você pedir para parar.",
        "Para parar, desligue em Perfil, aba Conta, ou fale com a gente.",
      ] },
      { title: "7. Por quanto tempo guardamos", items: [
        "Enquanto sua conta existir.",
        "Se você excluir a conta, apagamos seus dados pessoais e suas fotos. Ficam o nome nos gastos divididos, para não bagunçar as contas do grupo, o registro dos seus aceites e o que a lei mandar guardar. O roteiro e os gastos continuam com o grupo.",
      ] },
      { title: "8. Seus direitos", items: [
        "Você pode pedir para ver, corrigir, receber uma cópia ou apagar seus dados, saber com quem foram compartilhados e retirar uma autorização.",
        "No app, em Perfil, aba Conta, você baixa uma cópia dos seus dados e exclui a conta.",
        `Para o resto, escreva para ${LEGAL_CONTACT}. Você também pode reclamar à ANPD, a autoridade brasileira de proteção de dados.`,
      ] },
    ],
  },
  // O Google Play exige este endereço aberto, fora do app, com os passos e o que fica guardado.
  exclusao: {
    title: "Excluir sua conta",
    intro: `Como excluir sua conta do TripFlow, app da ${LEGAL_OWNER}, e o que acontece com os seus dados.`,
    sections: [
      { title: "1. Pelo app ou pelo site", items: [
        "Abra o TripFlow no celular, ou entre no site pelo navegador com a mesma conta. Não precisa instalar o app.",
        "Abra o menu, toque em Meu Perfil e depois na aba Conta.",
        "Se quiser guardar uma cópia, toque em Baixar meus dados antes.",
        "Toque em Excluir minha conta, digite EXCLUIR e confirme. A exclusão acontece na hora e não dá para desfazer.",
      ] },
      { title: "2. Sem acesso à conta", items: [
        `Escreva para ${LEGAL_CONTACT} a partir do e-mail da conta, com o assunto "Excluir conta". Respondemos em até 15 dias.`,
      ] },
      { title: "3. O que apagamos", items: [
        "Login, e-mail, CPF, data de nascimento, celular, e-mail de emergência, apelido, chave Pix e foto de perfil.",
        "Fotos que você enviou, sua localização, seus votos, curtidas, itens de checklist e convites que você criou.",
        "Viagens em que só você participava, com tudo o que havia nelas.",
      ] },
      { title: "4. O que fica e por quanto tempo", items: [
        "Seu nome nos gastos e acertos de viagens com outras pessoas, para as contas do grupo continuarem certas. Ele é apagado quando a viagem for apagada.",
        "O roteiro, os gastos e as fotos dos outros membros continuam com o grupo.",
        "O registro de quais termos você aceitou e quando, pelo prazo que a lei exigir.",
        "Nome e e-mail, só se você autorizou receber novidades, até você pedir para parar.",
      ] },
    ],
  },
};

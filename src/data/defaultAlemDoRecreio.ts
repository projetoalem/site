import { CmsPage, MenuItem, SiteSettings } from '../types/cms';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'global',
  siteName: 'Além do Recreio',
  tagline: 'Arte • Vivências • Diálogo',
  subtitle: 'Arte, Cultura, Educação e Diversidade',
  description:
    'Iniciativa cultural e pedagógica que amplia o horizonte escolar e comunitário por meio da arte, da escuta ativa e da celebração das diversidades.',
  logoHeaderUrl: '/assets/aistudio/logo_horizontal_0fc72e51.png',
  logoFooterUrl: '/assets/aistudio/logo1_71e51c45.png',
  logoVerticalUrl: '/assets/aistudio/logo_2_afbdf6e6.png',
  faviconUrl: '/assets/aistudio/logo1_71e51c45.png',
  primaryColor: '#4A1D51',
  secondaryColor: '#B0366D',
  accentColor: '#F28C28',
  tealColor: '#2E8B8E',
  creamColor: '#F5E7D9',
  contactEmail: 'contato@alemdorecreio.org',
  contactPhone: '(11) 99999-0000',
  locationText: 'Atuação em escolas, espaços culturais e territórios comunitários',
  footerText: 'Além do Recreio — Arte, Cultura, Educação e Diversidade.',
  ctaLabel: 'Participar',
  ctaTarget: 'contato',
};

export const DEFAULT_MENUS: MenuItem[] = [
  {
    id: 'menu-header-inicio',
    label: 'Início',
    location: 'header',
    linkType: 'page',
    target: 'home',
    order: 1,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
  {
    id: 'menu-header-sobre',
    label: 'O Projeto',
    location: 'header',
    linkType: 'page',
    target: 'sobre',
    order: 2,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
  {
    id: 'menu-header-vivencias',
    label: 'Vivências',
    location: 'header',
    linkType: 'page',
    target: 'vivencias',
    order: 3,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
  {
    id: 'menu-header-contato',
    label: 'Contato',
    location: 'header',
    linkType: 'page',
    target: 'contato',
    order: 4,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
  {
    id: 'menu-footer-sobre',
    label: 'Sobre o Projeto',
    location: 'footer',
    linkType: 'page',
    target: 'sobre',
    order: 1,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
  {
    id: 'menu-footer-vivencias',
    label: 'Agenda & Vivências',
    location: 'footer',
    linkType: 'page',
    target: 'vivencias',
    order: 2,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
  {
    id: 'menu-footer-contato',
    label: 'Fale Conosco',
    location: 'footer',
    linkType: 'page',
    target: 'contato',
    order: 3,
    parentId: '',
    visible: true,
    openInNewTab: false,
  },
];

const FEATURED_CARDS = [
  {
    title: 'Mural Coletivo: As Cores da Nossa Escola',
    meta: 'Arte · Março 2026',
    description:
      'Pintura participativa no pátio central envolvendo 120 estudantes na criação de um painel sobre pertencimento.',
    fullText:
      'Durante três tardes de vivência, estudantes do ensino fundamental se reuniram no pátio para transformar um muro cinza em um retrato coletivo da comunidade escolar.\n\nA partir de conversas sobre memórias do bairro e sonhos para o futuro, cada turma desenhou símbolos e gestos em movimento, compondo um mural vibrante com as cores do diálogo e da diversidade.',
    imageUrl: '',
    linkUrl: '',
  },
  {
    title: 'Roda de Diálogo: Escutas sobre Diversidade',
    meta: 'Diálogo · Abril 2026',
    description:
      'Encontro formativo com jovens e docentes para conversar sobre respeito, identidade e convivência escolar.',
    fullText:
      'Com mediação horizontal e dinâmicas de palavra aberta, a roda promoveu um espaço seguro para que estudantes compartilhassem experiências e propusessem pactos de convivência.\n\nOs relatos inspiraram um caderno de práticas acolhedoras adotado pela equipe pedagógica ao longo do semestre.',
    imageUrl: '',
    linkUrl: '',
  },
  {
    title: 'Corpo em Movimento: Jogos Teatrais no Recreio',
    meta: 'Vivência · Maio 2026',
    description:
      'Série de encontros lúdicos que transformam o intervalo escolar em espaço de dança, improviso e cooperação.',
    fullText:
      'Utilizando jogos cooperativos, música percussiva e expressão corporal, o laboratório convida crianças a redescobrirem o próprio corpo e o espaço do recreio.\n\nSem competição, cada participante experimenta liderar, escutar e criar coreografias espontâneas em grupo.',
    imageUrl: '',
    linkUrl: '',
  },
];

export const DEFAULT_PAGES: CmsPage[] = [
  {
    id: 'home',
    slug: 'home',
    title: 'Início',
    seoDescription:
      'Portal do projeto Além do Recreio: arte, vivências educativas, diálogos e diversidade cultural.',
    status: 'published',
    showInSitemap: true,
    blocks: [
      {
        id: 'block-home-hero',
        type: 'hero',
        heading: 'Quando a escola se abre para o mundo, cada encontro vira criação.',
        subheading: 'Arte • Vivências • Diálogo',
        body: 'O Além do Recreio promove oficinas artísticas, rodas de conversa e experiências educativas que conectam estudantes, educadores e comunidades em torno da cultura e da diversidade.',
        background: 'white',
        accent: 'purple',
        ctaLabel: 'Explorar Vivências',
        ctaUrl: 'vivencias',
        imageUrl: '',
        items: [],
      },
      {
        id: 'block-home-pillars',
        type: 'pillars',
        heading: 'Quatro eixos que movem o projeto',
        subheading: 'Nossa atuação cotidiana',
        body: 'Cada atividade nasce do encontro entre expressão artística, escuta sensível e respeito às múltiplas identidades que compõem o território.',
        background: 'cream',
        accent: 'teal',
        ctaLabel: 'Conhecer nossa história',
        ctaUrl: 'sobre',
        items: [
          {
            title: '01. Arte em Movimento',
            description:
              'Oficinas de pintura, expressão corporal, música e criação coletiva que despertam o olhar sensível.',
            meta: 'Linguagens Expressivas',
            imageUrl: '',
          },
          {
            title: '02. Vivências de Território',
            description:
              'Ocupações culturais no tempo livre escolar e em praças comunitárias com foco na convivência.',
            meta: 'Experiência Coletiva',
            imageUrl: '',
          },
          {
            title: '03. Diálogo e Escuta',
            description:
              'Rodas de conversa horizontais para construir vínculos, empatia e protagonismo juvenil.',
            meta: 'Mediação Cultural',
            imageUrl: '',
          },
          {
            title: '04. Educação e Diversidade',
            description:
              'Práticas pedagógicas inclusivas que valorizam memórias, ancestralidades e pluralidade.',
            meta: 'Cultura Plural',
            imageUrl: '',
          },
        ],
      },
      {
        id: 'block-home-cards',
        type: 'cards_grid',
        heading: 'Destaques e Ações Realizadas',
        subheading: 'Acervo vivo de encontros',
        body: 'Acompanhe as ações realizadas em parceria com escolas, coletivos culturais e educadores.',
        background: 'neutral',
        accent: 'teal',
        ctaLabel: 'Ver página de vivências',
        ctaUrl: 'vivencias',
        items: FEATURED_CARDS,
      },
      {
        id: 'block-home-cta',
        type: 'cta_banner',
        heading: 'Leve o Além do Recreio para sua escola ou espaço cultural',
        subheading: 'Parcerias & Mediação',
        body: 'Desenvolvemos percursos formativos, oficinas pontuais e projetos integrados adaptados à realidade da sua comunidade.',
        background: 'purple',
        accent: 'orange',
        ctaLabel: 'Entrar em contato',
        ctaUrl: 'contato',
        items: [],
      },
    ],
  },
  {
    id: 'sobre',
    slug: 'sobre',
    title: 'O Projeto',
    seoDescription:
      'Conheça os princípios, a metodologia e a identidade visual do projeto Além do Recreio.',
    status: 'published',
    showInSitemap: true,
    blocks: [
      {
        id: 'block-sobre-hero',
        type: 'rich_text',
        heading: 'Um convite para habitar o intervalo como território de criação',
        subheading: 'Sobre o Além do Recreio',
        body: 'O projeto Além do Recreio nasceu da percepção de que o tempo da pausa, do brincar e da convivência guarda uma potência educativa imensa.\n\nAo unir arte, cultura, educação e diversidade, criamos ambientes acolhedores onde crianças, jovens e educadores podem experimentar novas linguagens, compartilhar histórias e fortalecer o senso de pertencimento.\n\nNossa identidade visual traduz exatamente esse movimento: corpos em dança, pinceladas orgânicas e cores vibrantes que dialogam entre si sem perder suas singularidades.',
        background: 'cream',
        accent: 'magenta',
        ctaLabel: 'Ver agenda de vivências',
        ctaUrl: 'vivencias',
        items: [],
      },
      {
        id: 'block-sobre-gallery',
        type: 'gallery',
        heading: 'Expressões e Territórios de Atuação',
        subheading: 'Arte • Cultura • Educação • Diversidade',
        body: 'Frentes de trabalho desenvolvidas com escolas públicas, centros culturais e organizações comunitárias.',
        background: 'white',
        accent: 'magenta',
        ctaLabel: '',
        ctaUrl: '',
        imageFit: 'contain',
        items: [
          {
            title: 'Ateliês de Pincel e Cor',
            description:
              'Experimentações plásticas coletivas com tintas naturais, colagens e murais participativos.',
            meta: 'Artes Visuais',
            imageUrl: '/assets/aistudio/logo_2_afbdf6e6.png',
          },
          {
            title: 'Círculos de Palavra e Afeto',
            description:
              'Encontros mediados para escuta ativa, contação de histórias e construção de acordos coletivos.',
            meta: 'Diálogo',
            imageUrl: '/assets/aistudio/logo1_71e51c45.png',
          },
          {
            title: 'Corpo, Ritmo e Brincadeira',
            description:
              'Jogos teatrais, danças circulares e ocupação criativa dos pátios escolares.',
            meta: 'Vivências',
            imageUrl: '/assets/aistudio/logo_horizontal_0fc72e51.png',
          },
        ],
      },
    ],
  },
  {
    id: 'vivencias',
    slug: 'vivencias',
    title: 'Vivências',
    seoDescription: 'Catálogo de oficinas, diálogos e ações culturais do Além do Recreio.',
    status: 'published',
    showInSitemap: true,
    blocks: [
      {
        id: 'block-vivencias-cards',
        type: 'cards_grid',
        heading: 'Vivências, Oficinas e Diálogos',
        subheading: 'Programação & Memória',
        body: 'Explore os encontros realizados e edite ou adicione novos cartões diretamente no editor desta página.',
        background: 'neutral',
        accent: 'teal',
        ctaLabel: 'Propor uma oficina',
        ctaUrl: 'contato',
        items: [
          ...FEATURED_CARDS,
          {
            title: 'Formação Docente: Arte como Ponte Pedagógica',
            meta: 'Educação · Junho 2026',
            description:
              'Oficina prática para professores integrarem linguagens artísticas e metodologias participativas em sala de aula.',
            fullText:
              'Voltado a educadores da rede pública e comunitária, o encontro apresenta ferramentas simples de mediação artística para enriquecer projetos interdisciplinares.\n\nOs participantes vivenciam na prática exercícios de desenho expressivo, contação de histórias e planejamento colaborativo.',
            imageUrl: '',
            linkUrl: '',
          },
          {
            title: 'Mostra Vozes Plurais: Culturas que Encontram',
            meta: 'Diversidade · Julho 2026',
            description:
              'Celebração aberta à comunidade com exposições visuais, saraus e oficinas intergeracionais.',
            fullText:
              'A mostra reúne famílias, artistas locais, estudantes e educadores para celebrar a pluralidade cultural do território.\n\nAo longo de um sábado inteiro, o espaço recebe instalações visuais produzidas nas oficinas, apresentações musicais e estações de pintura abertas a todas as idades.',
            imageUrl: '',
            linkUrl: '',
          },
        ],
      },
    ],
  },
  {
    id: 'contato',
    slug: 'contato',
    title: 'Contato',
    seoDescription: 'Fale com a equipe do Além do Recreio para parcerias, oficinas e dialogos.',
    status: 'published',
    showInSitemap: true,
    blocks: [
      {
        id: 'block-contato-section',
        type: 'contact_section',
        heading: 'Vamos construir uma vivência juntos?',
        subheading: 'Contato & Parcerias',
        body: 'Envie uma mensagem para agendar oficinas, propor parcerias com escolas ou conhecer mais sobre nossa metodologia.',
        background: 'neutral',
        accent: 'orange',
        ctaLabel: '',
        ctaUrl: '',
        items: [],
      },
    ],
  },
];

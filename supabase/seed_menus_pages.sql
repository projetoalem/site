-- ============================================================================
-- Seed Inicial de Produção: APENAS Menus e Páginas
-- Cole este arquivo no SQL Editor do Supabase e clique em "Run".
--
-- O que ele faz:
--   1) Insere os 5 links iniciais em public.menus (cabeçalho e rodapé).
--   2) Insere as 3 páginas básicas em public.pages (home, sobre, contato).
--   3) Não altera site_settings nem admins.
--   4) Usa ON CONFLICT DO NOTHING para não sobrescrever itens já editados.
-- ============================================================================

-- 1. Menus padrão (cabeçalho e rodapé)
insert into public.menus (
  id,
  label,
  location,
  link_type,
  target,
  sort_order,
  parent_id,
  visible,
  open_in_new_tab,
  author_id
)
values
  ('menu-header-inicio',  'Início',    'header', 'page', 'home',    1, '', true, false, 'sql-seed'),
  ('menu-header-sobre',   'O Projeto', 'header', 'page', 'sobre',   2, '', true, false, 'sql-seed'),
  ('menu-header-contato', 'Contato',   'header', 'page', 'contato', 3, '', true, false, 'sql-seed'),
  ('menu-footer-sobre',   'O Projeto', 'footer', 'page', 'sobre',   1, '', true, false, 'sql-seed'),
  ('menu-footer-contato', 'Contato',   'footer', 'page', 'contato', 2, '', true, false, 'sql-seed')
on conflict (id) do nothing;

-- 2. Páginas padrão (Início, O Projeto, Contato)
insert into public.pages (
  id,
  slug,
  title,
  seo_description,
  status,
  show_in_sitemap,
  blocks,
  author_id
)
values
  (
    'home',
    'home',
    'Início',
    'Portal do projeto Além do Recreio: arte, cultura, educação e diversidade.',
    'published',
    true,
    $json$[
      {
        "id": "block-home-hero",
        "type": "hero",
        "heading": "Quando a escola se abre para o mundo, cada encontro vira criação.",
        "subheading": "Arte • Vivências • Diálogo",
        "body": "O Além do Recreio promove oficinas artísticas, rodas de conversa e experiências educativas que conectam estudantes, educadores e comunidades em torno da cultura e da diversidade.",
        "background": "white",
        "accent": "purple",
        "ctaLabel": "Conhecer o Projeto",
        "ctaUrl": "sobre",
        "imageUrl": "",
        "items": []
      },
      {
        "id": "block-home-pillars",
        "type": "pillars",
        "heading": "Nossos Pilares",
        "subheading": "Atuação cotidiana",
        "body": "Cada atividade nasce do encontro entre expressão artística, escuta sensível e respeito às múltiplas identidades.",
        "background": "cream",
        "accent": "teal",
        "ctaLabel": "Fale Conosco",
        "ctaUrl": "contato",
        "items": [
          {
            "title": "01. Arte em Movimento",
            "description": "Oficinas artísticas e criação coletiva que despertam o olhar sensível.",
            "meta": "Arte",
            "imageUrl": ""
          },
          {
            "title": "02. Vivências de Território",
            "description": "Ocupações culturais no tempo livre escolar e em espaços comunitários.",
            "meta": "Cultura",
            "imageUrl": ""
          },
          {
            "title": "03. Diálogo e Escuta",
            "description": "Rodas de conversa horizontais para construir vínculos e protagonismo.",
            "meta": "Diálogo",
            "imageUrl": ""
          },
          {
            "title": "04. Educação e Diversidade",
            "description": "Práticas pedagógicas inclusivas que valorizam memórias e pluralidade.",
            "meta": "Educação",
            "imageUrl": ""
          }
        ]
      },
      {
        "id": "block-home-cta",
        "type": "cta_banner",
        "heading": "Leve o Além do Recreio para sua escola ou espaço cultural",
        "subheading": "Parcerias",
        "body": "Entre em contato para construir percursos formativos e oficinas adaptadas à realidade da sua comunidade.",
        "background": "purple",
        "accent": "orange",
        "ctaLabel": "Entrar em contato",
        "ctaUrl": "contato",
        "items": []
      }
    ]$json$::jsonb,
    'sql-seed'
  ),
  (
    'sobre',
    'sobre',
    'O Projeto',
    'Conheça os princípios e a proposta educativa do projeto Além do Recreio.',
    'published',
    true,
    $json$[
      {
        "id": "block-sobre-text",
        "type": "rich_text",
        "heading": "Um convite para habitar o intervalo como território de criação",
        "subheading": "Sobre o Projeto",
        "body": "O projeto Além do Recreio nasceu da percepção de que o tempo da pausa, do brincar e da convivência guarda uma potência educativa imensa.\n\nAo unir arte, cultura, educação e diversidade, criamos ambientes acolhedores onde crianças, jovens e educadores podem experimentar novas linguagens, compartilhar histórias e fortalecer o senso de pertencimento.",
        "background": "cream",
        "accent": "magenta",
        "ctaLabel": "Fale Conosco",
        "ctaUrl": "contato",
        "items": []
      }
    ]$json$::jsonb,
    'sql-seed'
  ),
  (
    'contato',
    'contato',
    'Contato',
    'Fale com a equipe do Além do Recreio para parcerias e informações.',
    'published',
    true,
    $json$[
      {
        "id": "block-contato-section",
        "type": "contact_section",
        "heading": "Vamos conversar?",
        "subheading": "Contato & Parcerias",
        "body": "Entre em contato com a nossa equipe pelos canais de atendimento para parcerias, oficinas e informações.",
        "background": "neutral",
        "accent": "orange",
        "ctaLabel": "",
        "ctaUrl": "",
        "items": []
      }
    ]$json$::jsonb,
    'sql-seed'
  )
on conflict do nothing;

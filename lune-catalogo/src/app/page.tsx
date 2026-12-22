import CatalogoClient from './CatalogoClient';

export const revalidate = 60;

interface Perfume {
  id: number;
  nome: string;
  marca: string | null;
  genero: 'feminino' | 'masculino' | 'compartilhavel';
  preco: number;
  tipo: string | null;
  ml?: number;
}

async function getPerfumes(): Promise<Perfume[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY não configuradas.');
    return [];
  }
  try {
    // O Supabase devolve no máximo 1000 linhas por consulta.
    const todos: Perfume[] = [];
    // Sem a permissão de ler "ml" (legacy/migration_catalogo_volume.sql), busca sem a coluna.
    let colunas = 'id,nome,marca,genero,preco,tipo,ml';
    for (;;) {
      const res = await fetch(
        `${url}/rest/v1/perfumes?select=${colunas}&order=nome.asc,id.asc&limit=1000&offset=${todos.length}`,
        { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate } }
      );
      if (!res.ok) {
        if (!colunas.endsWith(',ml')) return [];
        colunas = colunas.replace(',ml', '');
        continue;
      }
      const pagina: Perfume[] = await res.json();
      todos.push(...pagina);
      if (pagina.length < 1000) return todos;
    }
  } catch {
    return [];
  }
}

export default async function Home() {
  const perfumes = await getPerfumes();
  return <CatalogoClient perfumes={perfumes} />;
}

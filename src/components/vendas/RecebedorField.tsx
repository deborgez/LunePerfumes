'use client';

import { Btn, FormGroup, Input } from '@/components/shared/ui';

interface RecebedorFieldProps {
  diferente: boolean;
  nome: string;
  onDiferente: (v: boolean) => void;
  onNome: (v: string) => void;
}

// Comprador e recebedor: a etiqueta sai com o nome de quem recebe o perfume.
export default function RecebedorField({ diferente, nome, onDiferente, onNome }: RecebedorFieldProps) {
  return (
    <div className="mb-2.5">
      <FormGroup label="Quem recebe o perfume (nome na etiqueta)">
        <div className="flex gap-1.5" role="group" aria-label="Recebedor">
          <Btn size="sm" variant={!diferente ? 'primary' : 'default'} aria-pressed={!diferente} onClick={() => onDiferente(false)}>
            Mesma pessoa
          </Btn>
          <Btn size="sm" variant={diferente ? 'primary' : 'default'} aria-pressed={diferente} onClick={() => onDiferente(true)}>
            Pessoa diferente
          </Btn>
        </div>
      </FormGroup>
      {diferente && (
        <div className="mt-2">
          <Input placeholder="Nome de quem vai receber" value={nome} onChange={(e) => onNome(e.target.value)} aria-label="Nome do recebedor" />
        </div>
      )}
    </div>
  );
}

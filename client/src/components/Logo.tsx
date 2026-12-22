import { cn } from '../lib/cn'

type Props = { className?: string }

/** Marca de Unblock: globo de diálogo geométrico de trazo uniforme (3 u) con la
 *  cola abajo a la izquierda. Un solo path con evenodd para el hueco interior.
 *  Los bordes rectos caen en múltiplos de 1.5 para que a 16 px queden en
 *  píxeles enteros. Decorativo: el texto accesible lo pone el contenedor. */
export const Logo = ({ className }: Props) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={cn('size-5 shrink-0', className)}
  >
    <path
      fillRule="evenodd"
      d="M1.5 3h21v13.5H18v1L6 22.5v-6H1.5V3Zm3 3v7.5H9V18l6-2.5v-2h4.5V6h-15Z"
    />
  </svg>
)

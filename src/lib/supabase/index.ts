'use client';

import { createClient } from './client';

// Cliente único do navegador, usado pelos hooks das páginas.
export const supabase = createClient();

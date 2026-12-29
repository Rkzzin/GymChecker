export interface Member {
  id: string;
  name: string;
}

export interface Membership {
  id: string;
  memberId: string;
  startDate: string; // 'YYYY-MM-DD' (como vem do banco)
  endDate: string;
  planName: string;
  price: number;
  paidAmount: number | null; // soma dos pagamentos ligados a esta matrícula
}

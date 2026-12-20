import { CommitteeAccount } from './forum';
import { JudgeAccount } from './judging';

export type StaffRole = 'admin' | 'panitia' | 'judge';

export type StaffSession =
  | {
      role: 'admin';
      token: string;
      actorName: string;
    }
  | {
      role: 'panitia';
      token: string;
      actorName: string;
      account: CommitteeAccount | null;
    }
  | {
      role: 'judge';
      token: string;
      actorName: string;
      account: JudgeAccount | null;
    };

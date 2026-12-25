import type { SexualActivityDetails } from '@/lib/cycle/pregnancyAwareness';
import type {
  DischargeType,
  FlowIntensity,
  OvulationTestResult,
  PregnancyTestResult,
  SexDrive,
} from '@/types/database';

export type DayLogForm = {
  flow: FlowIntensity | null;
  pain: number | null;
  mood: number | null;
  energy: number | null;
  notes: string;
  symptoms: Record<string, number>;
  discharge: DischargeType | null;
  pregnancyTest: PregnancyTestResult | null;
  ovulationTest: OvulationTestResult | null;
  sexDrive: SexDrive | null;
  sleepHours: number | null;
  waterGlasses: number | null;
  weightKg: number | null;
  bbtCelsius: number | null;
};

export type UpdateForm = <K extends keyof DayLogForm>(key: K, value: DayLogForm[K]) => void;

export type Protection = NonNullable<SexualActivityDetails['protection']>;

export type Intimacy = { hadSex: boolean; protection: Protection; method: string | null; ec: boolean };

export type FormTabProps = {
  form: DayLogForm;
  update: UpdateForm;
  disabled: boolean;
};

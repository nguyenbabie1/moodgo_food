import { CSSProperties } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { useWeatherTheme } from '../context/WeatherThemeContext';

interface SnowflakeSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
}

interface PetalSpec {
  id: number;
  left: string;
  width: number;
  height: number;
  duration: string;
  delay: string;
  drift: string;
  driftEnd: string;
  color: string;
}

interface RainSpec {
  id: number;
  left: string;
  height: number;
  duration: string;
  delay: string;
}

// 24 multi-depth snowflakes (small distant, medium mid-air, large foreground)
const SNOWFLAKES: SnowflakeSpec[] = [
  { id: 1, left: '3%', size: 4, duration: '11.5s', delay: '-1.2s', drift: '22px', opacity: 0.55 },
  { id: 2, left: '7%', size: 7, duration: '8.2s', delay: '-4.1s', drift: '-28px', opacity: 0.75 },
  { id: 3, left: '11%', size: 5, duration: '10.4s', delay: '-7.5s', drift: '30px', opacity: 0.62 },
  { id: 4, left: '16%', size: 9, duration: '7.4s', delay: '-2.3s', drift: '40px', opacity: 0.82 },
  { id: 5, left: '20%', size: 4, duration: '12.6s', delay: '-6.0s', drift: '-18px', opacity: 0.48 },
  { id: 6, left: '24%', size: 6, duration: '9.1s', delay: '-0.8s', drift: '26px', opacity: 0.7 },
  { id: 7, left: '29%', size: 8, duration: '7.9s', delay: '-5.2s', drift: '-34px', opacity: 0.78 },
  { id: 8, left: '33%', size: 4, duration: '11.8s', delay: '-9.1s', drift: '20px', opacity: 0.52 },
  { id: 9, left: '38%', size: 6, duration: '8.8s', delay: '-3.4s', drift: '32px', opacity: 0.68 },
  { id: 10, left: '42%', size: 10, duration: '6.9s', delay: '-1.9s', drift: '-42px', opacity: 0.85 },
  { id: 11, left: '47%', size: 5, duration: '10.2s', delay: '-6.7s', drift: '24px', opacity: 0.6 },
  { id: 12, left: '51%', size: 7, duration: '8.5s', delay: '-4.8s', drift: '-26px', opacity: 0.72 },
  { id: 13, left: '56%', size: 4, duration: '12.2s', delay: '-8.3s', drift: '18px', opacity: 0.5 },
  { id: 14, left: '60%', size: 8, duration: '7.6s', delay: '-0.5s', drift: '36px', opacity: 0.8 },
  { id: 15, left: '64%', size: 5, duration: '9.9s', delay: '-5.9s', drift: '-22px', opacity: 0.62 },
  { id: 16, left: '69%', size: 9, duration: '7.2s', delay: '-2.7s', drift: '38px', opacity: 0.84 },
  { id: 17, left: '73%', size: 4, duration: '11.4s', delay: '-7.1s', drift: '-20px', opacity: 0.52 },
  { id: 18, left: '78%', size: 6, duration: '8.9s', delay: '-3.9s', drift: '28px', opacity: 0.7 },
  { id: 19, left: '82%', size: 7, duration: '8.1s', delay: '-1.5s', drift: '-30px', opacity: 0.74 },
  { id: 20, left: '86%', size: 5, duration: '10.6s', delay: '-6.4s', drift: '22px', opacity: 0.58 },
  { id: 21, left: '90%', size: 8, duration: '7.8s', delay: '-4.4s', drift: '-36px', opacity: 0.78 },
  { id: 22, left: '93%', size: 4, duration: '12.0s', delay: '-8.9s', drift: '16px', opacity: 0.5 },
  { id: 23, left: '96%', size: 6, duration: '9.4s', delay: '-2.1s', drift: '-24px', opacity: 0.66 },
  { id: 24, left: '14%', size: 5, duration: '10.8s', delay: '-9.6s', drift: '26px', opacity: 0.56 },
];

// 18 drifting Tet peach & apricot blossom petals
const TET_PETALS: PetalSpec[] = [
  { id: 1, left: '6%', width: 10, height: 6, duration: '10.5s', delay: '-1.0s', drift: '-32px', driftEnd: '-74px', color: '#FDA4AF' },
  { id: 2, left: '14%', width: 9, height: 6, duration: '12.2s', delay: '-4.2s', drift: '-44px', driftEnd: '-92px', color: '#FDE047' },
  { id: 3, left: '21%', width: 11, height: 7, duration: '9.8s', delay: '-7.4s', drift: '-28px', driftEnd: '-66px', color: '#FB7185' },
  { id: 4, left: '29%', width: 8, height: 5, duration: '11.6s', delay: '-2.8s', drift: '-40px', driftEnd: '-84px', color: '#FACC15' },
  { id: 5, left: '36%', width: 10, height: 6, duration: '10.1s', delay: '-6.1s', drift: '-36px', driftEnd: '-78px', color: '#FDA4AF' },
  { id: 6, left: '44%', width: 9, height: 6, duration: '12.8s', delay: '-0.6s', drift: '-48px', driftEnd: '-96px', color: '#FDE047' },
  { id: 7, left: '52%', width: 12, height: 7, duration: '9.5s', delay: '-5.0s', drift: '-30px', driftEnd: '-68px', color: '#FB7185' },
  { id: 8, left: '59%', width: 8, height: 5, duration: '11.9s', delay: '-8.5s', drift: '-42px', driftEnd: '-88px', color: '#FBBF24' },
  { id: 9, left: '66%', width: 10, height: 6, duration: '10.4s', delay: '-3.3s', drift: '-34px', driftEnd: '-76px', color: '#FDA4AF' },
  { id: 10, left: '73%', width: 9, height: 6, duration: '12.0s', delay: '-6.8s', drift: '-46px', driftEnd: '-94px', color: '#FDE047' },
  { id: 11, left: '80%', width: 11, height: 7, duration: '9.9s', delay: '-1.9s', drift: '-32px', driftEnd: '-72px', color: '#FB7185' },
  { id: 12, left: '87%', width: 8, height: 5, duration: '11.4s', delay: '-4.7s', drift: '-40px', driftEnd: '-82px', color: '#FACC15' },
  { id: 13, left: '93%', width: 10, height: 6, duration: '10.7s', delay: '-7.9s', drift: '-36px', driftEnd: '-78px', color: '#FDA4AF' },
  { id: 14, left: '18%', width: 9, height: 5, duration: '12.5s', delay: '-9.1s', drift: '-44px', driftEnd: '-90px', color: '#FBBF24' },
  { id: 15, left: '48%', width: 10, height: 6, duration: '10.9s', delay: '-2.2s', drift: '-34px', driftEnd: '-74px', color: '#FB7185' },
  { id: 16, left: '62%', width: 8, height: 5, duration: '11.7s', delay: '-5.5s', drift: '-38px', driftEnd: '-80px', color: '#FDE047' },
  { id: 17, left: '76%', width: 10, height: 6, duration: '10.2s', delay: '-8.1s', drift: '-30px', driftEnd: '-70px', color: '#FDA4AF' },
  { id: 18, left: '90%', width: 9, height: 6, duration: '12.1s', delay: '-3.6s', drift: '-42px', driftEnd: '-86px', color: '#FACC15' },
];

const SCENE_RAIN_DROPS: RainSpec[] = [
  { id: 1, left: '6%', height: 34, duration: '1.65s', delay: '-0.2s' },
  { id: 2, left: '13%', height: 28, duration: '1.85s', delay: '-0.9s' },
  { id: 3, left: '20%', height: 38, duration: '1.55s', delay: '-0.4s' },
  { id: 4, left: '27%', height: 30, duration: '1.9s', delay: '-1.3s' },
  { id: 5, left: '34%', height: 36, duration: '1.7s', delay: '-0.7s' },
  { id: 6, left: '41%', height: 26, duration: '1.95s', delay: '-1.1s' },
  { id: 7, left: '48%', height: 34, duration: '1.6s', delay: '-0.3s' },
  { id: 8, left: '55%', height: 32, duration: '1.8s', delay: '-1.4s' },
  { id: 9, left: '62%', height: 38, duration: '1.5s', delay: '-0.6s' },
  { id: 10, left: '69%', height: 28, duration: '1.85s', delay: '-1.0s' },
  { id: 11, left: '76%', height: 34, duration: '1.7s', delay: '-0.1s' },
  { id: 12, left: '83%', height: 30, duration: '1.9s', delay: '-1.2s' },
  { id: 13, left: '90%', height: 36, duration: '1.65s', delay: '-0.5s' },
  { id: 14, left: '95%', height: 28, duration: '1.8s', delay: '-0.8s' },
];

interface RisingEmberSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  driftEnd: string;
  color: string;
  glow: string;
  opacity: number;
}

interface SparkCascadeSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  driftEnd: string;
  color: string;
  glow: string;
}

const HALLOWEEN_EMBERS: RisingEmberSpec[] = [
  { id: 1, left: '6%', size: 6, duration: '11.2s', delay: '-1.4s', drift: '28px', driftEnd: '-16px', color: '#FB923C', glow: 'rgba(251,146,60,0.75)', opacity: 0.72 },
  { id: 2, left: '13%', size: 8, duration: '9.8s', delay: '-4.2s', drift: '-24px', driftEnd: '18px', color: '#C084FC', glow: 'rgba(192,132,252,0.75)', opacity: 0.78 },
  { id: 3, left: '20%', size: 5, duration: '12.4s', delay: '-7.1s', drift: '22px', driftEnd: '-20px', color: '#F97316', glow: 'rgba(249,115,22,0.7)', opacity: 0.68 },
  { id: 4, left: '28%', size: 7, duration: '10.6s', delay: '-2.6s', drift: '-30px', driftEnd: '14px', color: '#A855F7', glow: 'rgba(168,85,247,0.75)', opacity: 0.76 },
  { id: 5, left: '35%', size: 9, duration: '9.4s', delay: '-5.8s', drift: '32px', driftEnd: '-22px', color: '#FB923C', glow: 'rgba(251,146,60,0.8)', opacity: 0.8 },
  { id: 6, left: '43%', size: 5, duration: '11.9s', delay: '-0.9s', drift: '-20px', driftEnd: '24px', color: '#D8B4FE', glow: 'rgba(216,180,254,0.7)', opacity: 0.65 },
  { id: 7, left: '51%', size: 7, duration: '10.1s', delay: '-6.5s', drift: '26px', driftEnd: '-18px', color: '#EA580C', glow: 'rgba(234,88,12,0.75)', opacity: 0.74 },
  { id: 8, left: '58%', size: 6, duration: '11.5s', delay: '-3.3s', drift: '-28px', driftEnd: '16px', color: '#C084FC', glow: 'rgba(192,132,252,0.75)', opacity: 0.72 },
  { id: 9, left: '66%', size: 8, duration: '9.6s', delay: '-8.2s', drift: '30px', driftEnd: '-24px', color: '#FB923C', glow: 'rgba(251,146,60,0.8)', opacity: 0.78 },
  { id: 10, left: '74%', size: 5, duration: '12.1s', delay: '-1.8s', drift: '-22px', driftEnd: '20px', color: '#A855F7', glow: 'rgba(168,85,247,0.72)', opacity: 0.68 },
  { id: 11, left: '81%', size: 7, duration: '10.3s', delay: '-4.9s', drift: '24px', driftEnd: '-14px', color: '#F97316', glow: 'rgba(249,115,22,0.75)', opacity: 0.75 },
  { id: 12, left: '89%', size: 6, duration: '11.0s', delay: '-7.6s', drift: '-26px', driftEnd: '18px', color: '#C084FC', glow: 'rgba(192,132,252,0.72)', opacity: 0.7 },
  { id: 13, left: '94%', size: 8, duration: '9.9s', delay: '-2.1s', drift: '20px', driftEnd: '-22px', color: '#FB923C', glow: 'rgba(251,146,60,0.78)', opacity: 0.76 },
  { id: 14, left: '47%', size: 6, duration: '11.6s', delay: '-9.0s', drift: '-18px', driftEnd: '22px', color: '#A855F7', glow: 'rgba(168,85,247,0.72)', opacity: 0.68 },
];

const VALENTINE_PETALS: PetalSpec[] = [
  { id: 1, left: '5%', width: 10, height: 8, duration: '11.2s', delay: '-1.1s', drift: '-28px', driftEnd: '-66px', color: '#FB7185' },
  { id: 2, left: '13%', width: 9, height: 7, duration: '12.6s', delay: '-4.4s', drift: '-36px', driftEnd: '-80px', color: '#FDA4AF' },
  { id: 3, left: '22%', width: 11, height: 9, duration: '10.2s', delay: '-7.2s', drift: '-24px', driftEnd: '-58px', color: '#F43F5E' },
  { id: 4, left: '30%', width: 8, height: 7, duration: '11.9s', delay: '-2.5s', drift: '-34px', driftEnd: '-74px', color: '#FECDD3' },
  { id: 5, left: '38%', width: 10, height: 8, duration: '10.6s', delay: '-5.9s', drift: '-30px', driftEnd: '-68px', color: '#FB7185' },
  { id: 6, left: '46%', width: 9, height: 8, duration: '12.3s', delay: '-0.7s', drift: '-40px', driftEnd: '-86px', color: '#F43F5E' },
  { id: 7, left: '54%', width: 12, height: 9, duration: '9.9s', delay: '-4.8s', drift: '-26px', driftEnd: '-62px', color: '#FDA4AF' },
  { id: 8, left: '62%', width: 8, height: 7, duration: '11.5s', delay: '-8.1s', drift: '-36px', driftEnd: '-78px', color: '#FB7185' },
  { id: 9, left: '70%', width: 10, height: 8, duration: '10.8s', delay: '-3.1s', drift: '-30px', driftEnd: '-70px', color: '#F43F5E' },
  { id: 10, left: '78%', width: 9, height: 7, duration: '12.1s', delay: '-6.4s', drift: '-38px', driftEnd: '-82px', color: '#FDA4AF' },
  { id: 11, left: '86%', width: 11, height: 9, duration: '10.3s', delay: '-1.9s', drift: '-28px', driftEnd: '-64px', color: '#FB7185' },
  { id: 12, left: '93%', width: 8, height: 7, duration: '11.7s', delay: '-5.2s', drift: '-34px', driftEnd: '-74px', color: '#FECDD3' },
  { id: 13, left: '26%', width: 9, height: 8, duration: '12.0s', delay: '-9.3s', drift: '-32px', driftEnd: '-72px', color: '#F43F5E' },
  { id: 14, left: '66%', width: 10, height: 8, duration: '10.5s', delay: '-2.8s', drift: '-28px', driftEnd: '-66px', color: '#FDA4AF' },
];

const MIDAUTUMN_LANTERNS: RisingEmberSpec[] = [
  { id: 1, left: '7%', size: 8, duration: '12.2s', delay: '-1.2s', drift: '22px', driftEnd: '-16px', color: '#FDE047', glow: 'rgba(253,224,71,0.85)', opacity: 0.8 },
  { id: 2, left: '15%', size: 10, duration: '10.8s', delay: '-4.8s', drift: '-20px', driftEnd: '18px', color: '#FBBF24', glow: 'rgba(251,191,36,0.8)', opacity: 0.78 },
  { id: 3, left: '24%', size: 7, duration: '13.0s', delay: '-7.5s', drift: '26px', driftEnd: '-18px', color: '#F59E0B', glow: 'rgba(245,158,11,0.8)', opacity: 0.74 },
  { id: 4, left: '33%', size: 9, duration: '11.4s', delay: '-2.9s', drift: '-24px', driftEnd: '16px', color: '#FDE047', glow: 'rgba(253,224,71,0.85)', opacity: 0.82 },
  { id: 5, left: '42%', size: 6, duration: '12.6s', delay: '-6.2s', drift: '18px', driftEnd: '-22px', color: '#FB923C', glow: 'rgba(251,146,60,0.75)', opacity: 0.7 },
  { id: 6, left: '51%', size: 10, duration: '10.5s', delay: '-0.8s', drift: '-22px', driftEnd: '20px', color: '#FBBF24', glow: 'rgba(251,191,36,0.82)', opacity: 0.8 },
  { id: 7, left: '60%', size: 8, duration: '11.9s', delay: '-5.1s', drift: '24px', driftEnd: '-14px', color: '#FDE047', glow: 'rgba(253,224,71,0.82)', opacity: 0.76 },
  { id: 8, left: '69%', size: 9, duration: '11.1s', delay: '-8.4s', drift: '-26px', driftEnd: '18px', color: '#F59E0B', glow: 'rgba(245,158,11,0.78)', opacity: 0.78 },
  { id: 9, left: '78%', size: 7, duration: '12.8s', delay: '-3.6s', drift: '20px', driftEnd: '-20px', color: '#FBBF24', glow: 'rgba(251,191,36,0.8)', opacity: 0.72 },
  { id: 10, left: '86%', size: 10, duration: '10.9s', delay: '-6.9s', drift: '-18px', driftEnd: '22px', color: '#FDE047', glow: 'rgba(253,224,71,0.85)', opacity: 0.8 },
  { id: 11, left: '93%', size: 7, duration: '12.1s', delay: '-2.0s', drift: '22px', driftEnd: '-16px', color: '#FB923C', glow: 'rgba(251,146,60,0.76)', opacity: 0.72 },
  { id: 12, left: '46%', size: 8, duration: '11.6s', delay: '-9.2s', drift: '-20px', driftEnd: '16px', color: '#FBBF24', glow: 'rgba(251,191,36,0.8)', opacity: 0.75 },
];

const NEWYEAR_SPARKS: SparkCascadeSpec[] = [
  { id: 1, left: '6%', size: 5, duration: '8.4s', delay: '-0.8s', drift: '22px', driftEnd: '-18px', color: '#FDE047', glow: 'rgba(253,224,71,0.9)' },
  { id: 2, left: '12%', size: 6, duration: '7.6s', delay: '-3.1s', drift: '-24px', driftEnd: '20px', color: '#22D3EE', glow: 'rgba(34,211,238,0.9)' },
  { id: 3, left: '19%', size: 4, duration: '9.2s', delay: '-5.4s', drift: '18px', driftEnd: '-22px', color: '#FBBF24', glow: 'rgba(251,191,36,0.85)' },
  { id: 4, left: '26%', size: 7, duration: '7.2s', delay: '-1.9s', drift: '-20px', driftEnd: '24px', color: '#60A5FA', glow: 'rgba(96,165,250,0.85)' },
  { id: 5, left: '33%', size: 5, duration: '8.8s', delay: '-4.6s', drift: '26px', driftEnd: '-16px', color: '#FDE047', glow: 'rgba(253,224,71,0.9)' },
  { id: 6, left: '41%', size: 6, duration: '7.9s', delay: '-6.8s', drift: '-22px', driftEnd: '18px', color: '#22D3EE', glow: 'rgba(34,211,238,0.9)' },
  { id: 7, left: '48%', size: 5, duration: '8.5s', delay: '-2.3s', drift: '20px', driftEnd: '-24px', color: '#FBBF24', glow: 'rgba(251,191,36,0.85)' },
  { id: 8, left: '55%', size: 7, duration: '7.4s', delay: '-5.1s', drift: '-26px', driftEnd: '20px', color: '#FDE047', glow: 'rgba(253,224,71,0.92)' },
  { id: 9, left: '62%', size: 4, duration: '9.0s', delay: '-0.5s', drift: '24px', driftEnd: '-18px', color: '#38BDF8', glow: 'rgba(56,189,248,0.88)' },
  { id: 10, left: '70%', size: 6, duration: '7.8s', delay: '-3.9s', drift: '-18px', driftEnd: '22px', color: '#22D3EE', glow: 'rgba(34,211,238,0.9)' },
  { id: 11, left: '77%', size: 5, duration: '8.6s', delay: '-6.2s', drift: '22px', driftEnd: '-20px', color: '#FDE047', glow: 'rgba(253,224,71,0.9)' },
  { id: 12, left: '84%', size: 6, duration: '7.5s', delay: '-1.4s', drift: '-24px', driftEnd: '16px', color: '#60A5FA', glow: 'rgba(96,165,250,0.85)' },
  { id: 13, left: '91%', size: 5, duration: '8.9s', delay: '-4.2s', drift: '18px', driftEnd: '-22px', color: '#FBBF24', glow: 'rgba(251,191,36,0.88)' },
  { id: 14, left: '96%', size: 4, duration: '9.4s', delay: '-7.3s', drift: '-20px', driftEnd: '18px', color: '#22D3EE', glow: 'rgba(34,211,238,0.88)' },
];

const COOL_MOTES = [
  { left: '12%', bottom: '18%', size: 8, delay: '0s', duration: '5.2s' },
  { left: '28%', bottom: '32%', size: 6, delay: '1.4s', duration: '6.0s' },
  { left: '46%', bottom: '14%', size: 9, delay: '0.7s', duration: '5.5s' },
  { left: '66%', bottom: '26%', size: 7, delay: '2.1s', duration: '5.8s' },
  { left: '84%', bottom: '20%', size: 8, delay: '1.0s', duration: '6.2s' },
];

interface AmbientSceneBackdropProps {
  disabled?: boolean;
}

export function AmbientSceneBackdrop({
  disabled = false,
}: AmbientSceneBackdropProps) {
  const { theme } = useWeatherTheme();
  const prefersReducedMotion = useReducedMotion();

  if (disabled || prefersReducedMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <AnimatePresence mode="wait">
        {theme === 'christmas' && (
          <m.div
            key="scene-christmas"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            {/* Subtle festive warm top bokeh glow */}
            <div
              className="absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-40"
              style={{
                background:
                  'radial-gradient(circle, rgba(220, 38, 38, 0.14) 0%, transparent 70%)',
              }}
            />
            <div
              className="absolute -right-24 top-12 h-80 w-80 rounded-full opacity-40"
              style={{
                background:
                  'radial-gradient(circle, rgba(217, 119, 6, 0.14) 0%, transparent 70%)',
              }}
            />

            {/* 24 multi-depth snowflakes */}
            {SNOWFLAKES.map((flake) => (
              <span
                key={flake.id}
                className="moodgo-snow-flake absolute top-0 rounded-full bg-white shadow-[0_0_6px_rgba(148,163,184,0.45)]"
                style={
                  {
                    left: flake.left,
                    width: `${flake.size}px`,
                    height: `${flake.size}px`,
                    animationDuration: flake.duration,
                    animationDelay: flake.delay,
                    '--snow-drift': flake.drift,
                    '--snow-opacity': flake.opacity,
                  } as CSSProperties
                }
              />
            ))}
          </m.div>
        )}

        {theme === 'tet' && (
          <m.div
            key="scene-tet"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-20 -top-20 h-96 w-96 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(234, 179, 8, 0.18) 0%, rgba(234, 88, 12, 0.06) 55%, transparent 72%)',
              }}
            />
            {TET_PETALS.map((petal) => (
              <span
                key={petal.id}
                className="moodgo-petal-flake absolute top-0 rounded-[70%_30%_70%_30%]"
                style={
                  {
                    left: petal.left,
                    width: `${petal.width}px`,
                    height: `${petal.height}px`,
                    backgroundColor: petal.color,
                    animationDuration: petal.duration,
                    animationDelay: petal.delay,
                    '--petal-drift': petal.drift,
                    '--petal-drift-end': petal.driftEnd,
                  } as CSSProperties
                }
              />
            ))}
          </m.div>
        )}

        {theme === 'halloween' && (
          <m.div
            key="scene-halloween"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -left-24 -top-24 h-80 w-80 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(147, 51, 234, 0.16) 0%, transparent 72%)',
              }}
            />
            <div
              className="moodgo-warm-glow absolute -right-24 top-16 h-80 w-80 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(234, 88, 12, 0.14) 0%, transparent 72%)',
              }}
            />
            {HALLOWEEN_EMBERS.map((ember) => (
              <span
                key={ember.id}
                className="moodgo-ember-rise absolute top-0 rounded-full"
                style={
                  {
                    left: ember.left,
                    width: `${ember.size}px`,
                    height: `${ember.size}px`,
                    backgroundColor: ember.color,
                    boxShadow: `0 0 12px ${ember.glow}`,
                    animationDuration: ember.duration,
                    animationDelay: ember.delay,
                    '--ember-drift': ember.drift,
                    '--ember-drift-end': ember.driftEnd,
                    '--ember-opacity': ember.opacity,
                  } as CSSProperties
                }
              />
            ))}
          </m.div>
        )}

        {theme === 'valentine' && (
          <m.div
            key="scene-valentine"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-20 -top-20 h-96 w-96 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(225, 29, 72, 0.15) 0%, rgba(244, 63, 94, 0.06) 55%, transparent 72%)',
              }}
            />
            {VALENTINE_PETALS.map((petal) => (
              <span
                key={petal.id}
                className="moodgo-petal-flake absolute top-0 rounded-[80%_20%_80%_20%]"
                style={
                  {
                    left: petal.left,
                    width: `${petal.width}px`,
                    height: `${petal.height}px`,
                    backgroundColor: petal.color,
                    animationDuration: petal.duration,
                    animationDelay: petal.delay,
                    '--petal-drift': petal.drift,
                    '--petal-drift-end': petal.driftEnd,
                  } as CSSProperties
                }
              />
            ))}
          </m.div>
        )}

        {theme === 'midautumn' && (
          <m.div
            key="scene-midautumn"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -right-20 -top-24 h-96 w-96 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, rgba(180, 83, 9, 0.06) 55%, transparent 72%)',
              }}
            />
            {MIDAUTUMN_LANTERNS.map((lantern) => (
              <span
                key={lantern.id}
                className="moodgo-ember-rise absolute top-0 rounded-full"
                style={
                  {
                    left: lantern.left,
                    width: `${lantern.size}px`,
                    height: `${lantern.size}px`,
                    backgroundColor: lantern.color,
                    boxShadow: `0 0 14px ${lantern.glow}`,
                    animationDuration: lantern.duration,
                    animationDelay: lantern.delay,
                    '--ember-drift': lantern.drift,
                    '--ember-drift-end': lantern.driftEnd,
                    '--ember-opacity': lantern.opacity,
                  } as CSSProperties
                }
              />
            ))}
          </m.div>
        )}

        {theme === 'newyear' && (
          <m.div
            key="scene-newyear"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -left-24 -top-24 h-80 w-80 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(37, 99, 235, 0.16) 0%, transparent 72%)',
              }}
            />
            <div
              className="moodgo-warm-glow absolute -right-24 top-12 h-80 w-80 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(6, 182, 212, 0.15) 0%, transparent 72%)',
              }}
            />
            {NEWYEAR_SPARKS.map((spark) => (
              <span
                key={spark.id}
                className="moodgo-spark-cascade absolute top-0 rounded-full"
                style={
                  {
                    left: spark.left,
                    width: `${spark.size}px`,
                    height: `${spark.size}px`,
                    backgroundColor: spark.color,
                    boxShadow: `0 0 12px ${spark.glow}`,
                    animationDuration: spark.duration,
                    animationDelay: spark.delay,
                    '--spark-drift': spark.drift,
                    '--spark-drift-end': spark.driftEnd,
                  } as CSSProperties
                }
              />
            ))}
          </m.div>
        )}

        {theme === 'rainy' && (
          <m.div
            key="scene-rainy"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-warm-glow absolute -left-24 top-16 h-80 w-80 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(217, 119, 6, 0.14) 0%, transparent 70%)',
              }}
            />
            {SCENE_RAIN_DROPS.map((drop) => (
              <span
                key={drop.id}
                className="moodgo-scene-rain-drop absolute top-0 w-[1.5px] rounded-full bg-gradient-to-b from-amber-600/0 via-amber-700/35 to-amber-800/10"
                style={{
                  left: drop.left,
                  height: `${drop.height}px`,
                  animationDuration: drop.duration,
                  animationDelay: drop.delay,
                }}
              />
            ))}
          </m.div>
        )}

        {theme === 'hot' && (
          <m.div
            key="scene-hot"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <svg
              viewBox="0 0 240 240"
              className="moodgo-sun-spin absolute -right-24 -top-24 h-80 w-80 text-sky-400/20"
              fill="none"
            >
              <circle
                cx="120"
                cy="120"
                r="88"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="10 14"
              />
              <circle
                cx="120"
                cy="120"
                r="58"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="6 10"
              />
              <circle cx="120" cy="120" r="32" fill="rgba(56, 189, 248, 0.12)" />
            </svg>
            <svg
              viewBox="0 0 260 72"
              className="moodgo-cloud-drift absolute left-[8%] top-28 h-16 w-60 text-sky-400/10"
              fill="currentColor"
            >
              <path d="M48 56h154a20 20 0 0 0 2-39.8A32 32 0 0 0 142 10a28 28 0 0 0-50 12A18 18 0 0 0 48 56Z" />
            </svg>
          </m.div>
        )}

        {theme === 'cool' && (
          <m.div
            key="scene-cool"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <div
              className="moodgo-mint-glow absolute -right-20 top-12 h-80 w-80 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(16, 185, 129, 0.14) 0%, transparent 72%)',
              }}
            />
            <svg
              viewBox="0 0 240 68"
              className="moodgo-cloud-drift absolute right-[12%] top-24 h-16 w-56 text-emerald-500/10"
              fill="currentColor"
            >
              <path d="M44 52h144a18 18 0 0 0 2-35.8A28 28 0 0 0 132 10a24 24 0 0 0-44 10.5A16 16 0 0 0 44 52Z" />
            </svg>
            {COOL_MOTES.map((mote, idx) => (
              <span
                key={idx}
                className="moodgo-sun-mote absolute rounded-full bg-emerald-400/35"
                style={{
                  left: mote.left,
                  bottom: mote.bottom,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  animationDelay: mote.delay,
                  animationDuration: mote.duration,
                }}
              />
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

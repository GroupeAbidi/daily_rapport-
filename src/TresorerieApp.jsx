import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowUpRight, ArrowDownRight,
  Banknote, Building2, CalendarDays, CheckCircle2,
  ChevronRight, Clock, Eye, EyeOff, Factory, Info, Landmark,
  LayoutDashboard, LogOut, RefreshCw, Scale, ShieldCheck,
  Trash2, TrendingUp, TrendingDown, Upload, UserRound, Wallet, X, Zap,
} from 'lucide-react';
import { cloudEnabled, loadTreasuryReports, upsertTreasuryReport, deleteTreasuryReports } from './lib/supabaseTreasury.js';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer,
  Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts';

// ── Sample trend data (7 days, Minoterie + Conserverie only) ───────────────

// total = sum of all entity solde_final across the group
const SAMPLE_TREND = [
  { date: '06/12', total: 163700000, recettes: 11350500, depenses: 14989828 },
  { date: '07/12', total: 162800000, recettes: 9800000,  depenses: 11016496 },
  { date: '08/12', total: 160700000, recettes: 7400000,  depenses: 8000000  },
  { date: '09/12', total: 158800000, recettes: 6500000,  depenses: 7200000  },
  { date: '10/12', total: 156800000, recettes: 8100000,  depenses: 9200000  },
  { date: '11/12', total: 154300000, recettes: 7300000,  depenses: 8500000  },
  { date: '12/12', total: 129096191, recettes: 3581102,  depenses: 3428692  },
];

// ── Per-entity 7-day trend (last day = real values from PDF) ───────────────

const ENTITY_TREND = {
  groupe_minoterie: [
    { date: '06/12', total: 23916496, recettes: 11350500, depenses: 14989828 },
    { date: '07/12', total: 24200000, recettes: 9800000,  depenses: 9516496  },
    { date: '08/12', total: 23600000, recettes: 7400000,  depenses: 8000000  },
    { date: '09/12', total: 22900000, recettes: 6500000,  depenses: 7200000  },
    { date: '10/12', total: 21800000, recettes: 8100000,  depenses: 9200000  },
    { date: '11/12', total: 20600000, recettes: 7300000,  depenses: 8500000  },
    { date: '12/12', total: 19335449, recettes: 547546,   depenses: 167100   },
  ],
  conserverie: [
    { date: '06/12', total: 121796820, recettes: 0, depenses: 4615572 },
    { date: '07/12', total: 120500000, recettes: 0, depenses: 1296820 },
    { date: '08/12', total: 119200000, recettes: 0, depenses: 1300000 },
    { date: '09/12', total: 118100000, recettes: 0, depenses: 1100000 },
    { date: '10/12', total: 117300000, recettes: 0, depenses: 800000  },
    { date: '11/12', total: 116200000, recettes: 0, depenses: 1100000 },
    { date: '12/12', total: 96350191,  recettes: 0, depenses: 0        },
  ],
  minoterie_abid: [
    { date: '06/12', total: 6650000, recettes: 95000,  depenses: 0 },
    { date: '07/12', total: 6680000, recettes: 89000,  depenses: 0 },
    { date: '08/12', total: 6700000, recettes: 75000,  depenses: 0 },
    { date: '09/12', total: 6720000, recettes: 82000,  depenses: 0 },
    { date: '10/12', total: 6700000, recettes: 68000,  depenses: 0 },
    { date: '11/12', total: 6724785, recettes: 90000,  depenses: 0 },
    { date: '12/12', total: 6814299, recettes: 89514,  depenses: 0 },
  ],
  agrosati: [
    { date: '06/12', total: 3100000, recettes: 2500000, depenses: 2500000 },
    { date: '07/12', total: 3080000, recettes: 1800000, depenses: 1800000 },
    { date: '08/12', total: 3090000, recettes: 2200000, depenses: 2200000 },
    { date: '09/12', total: 3070000, recettes: 1500000, depenses: 1500000 },
    { date: '10/12', total: 3085000, recettes: 2000000, depenses: 2000000 },
    { date: '11/12', total: 3080196, recettes: 1700000, depenses: 1700000 },
    { date: '12/12', total: 3080196, recettes: 2670092, depenses: 2670092 },
  ],
  bbh_metal: [
    { date: '06/12', total: 2520000, recettes: 180000, depenses: 20000 },
    { date: '07/12', total: 2540000, recettes: 150000, depenses: 10000 },
    { date: '08/12', total: 2550000, recettes: 200000, depenses: 50000 },
    { date: '09/12', total: 2560000, recettes: 100000, depenses: 30000 },
    { date: '10/12', total: 2545000, recettes: 120000, depenses: 25000 },
    { date: '11/12', total: 2559850, recettes: 90000,  depenses: 15000 },
    { date: '12/12', total: 2809850, recettes: 272000, depenses: 22000 },
  ],
  transport: [
    { date: '06/12', total: 1250000, recettes: 0, depenses: 320000 },
    { date: '07/12', total: 1100000, recettes: 0, depenses: 150000 },
    { date: '08/12', total: 980000,  recettes: 0, depenses: 120000 },
    { date: '09/12', total: 870000,  recettes: 0, depenses: 110000 },
    { date: '10/12', total: 790000,  recettes: 0, depenses: 80000  },
    { date: '11/12', total: 687700,  recettes: 0, depenses: 102300 },
    { date: '12/12', total: 120200,  recettes: 0, depenses: 567500 },
  ],
  mgk: [
    { date: '06/12', total: 234000, recettes: 0, depenses: 1500 },
    { date: '07/12', total: 232500, recettes: 0, depenses: 1500 },
    { date: '08/12', total: 231500, recettes: 0, depenses: 1000 },
    { date: '09/12', total: 230800, recettes: 0, depenses: 700  },
    { date: '10/12', total: 230500, recettes: 0, depenses: 300  },
    { date: '11/12', total: 230357, recettes: 0, depenses: 143  },
    { date: '12/12', total: 228357, recettes: 0, depenses: 2000 },
  ],
  bascule: [
    { date: '06/12', total: 318000, recettes: 2500, depenses: 0 },
    { date: '07/12', total: 319000, recettes: 1800, depenses: 0 },
    { date: '08/12', total: 320000, recettes: 1200, depenses: 0 },
    { date: '09/12', total: 319500, recettes: 500,  depenses: 0 },
    { date: '10/12', total: 320000, recettes: 1000, depenses: 0 },
    { date: '11/12', total: 320475, recettes: 2000, depenses: 0 },
    { date: '12/12', total: 322425, recettes: 1950, depenses: 0 },
  ],
  bbh_plast: [
    { date: '06/12', total: 35221, recettes: 0, depenses: 0 },
    { date: '07/12', total: 35221, recettes: 0, depenses: 0 },
    { date: '08/12', total: 35221, recettes: 0, depenses: 0 },
    { date: '09/12', total: 35221, recettes: 0, depenses: 0 },
    { date: '10/12', total: 35221, recettes: 0, depenses: 0 },
    { date: '11/12', total: 35221, recettes: 0, depenses: 0 },
    { date: '12/12', total: 35221, recettes: 0, depenses: 0 },
  ],
};

// ── Sample report (12/12/2026 — 9 sociétés) ────────────────────────────────

const SAMPLE_REPORT = {
  report_date: '12/12/2026',
  entities: [
    {
      key: 'groupe_minoterie',
      name: 'SARL GROUPE MINOTERIE',
      solde_initial: 18955003.27,
      total_recette: 547546.00,
      total_depense: 167100.00,
      solde_final: 19335449.27,
      balance: 0.23,
      comptes: [
        {
          code: 'CC04-C-PRINCIPALE',
          label: 'CAISSE PRINCIPALE',
          solde_initial: 13165370.27,
          total_recette: 489400.00,
          total_depense: 167100.00,
          solde_final: 13487670.27,
          transactions: [
            { ref: 'CC04/01061/26', date: '12/12/2026 9:09', tiers: 'SEKFALI MED', motif: 'DEPENSE COMMUN', info: 'ACHAT LES ACCISSOIRE CAMERA', debit: 0, credit: 92800, solde: 13072570.27 },
            { ref: 'CC04/02092/26', date: '12/12/2026 10:23', tiers: 'YAAKOUB A/HAFID', motif: 'ENC CLIENT', info: 'FARINE', debit: 30000, credit: 0, solde: 13102570.27 },
            { ref: 'CC04/02093/26', date: '12/12/2026 10:24', tiers: 'ZEREG AYACHE', motif: 'ENC CLIENT', info: 'FARINE', debit: 30000, credit: 0, solde: 13132570.27 },
            { ref: 'CC04/02094/26', date: '12/12/2026 10:25', tiers: 'LAHMADI ABDENACER', motif: 'ENC CLIENT', info: 'FARINE', debit: 20000, credit: 0, solde: 13152570.27 },
            { ref: 'CC04/02095/26', date: '12/12/2026 10:26', tiers: 'BOUDRAS HOUCINE', motif: 'ENC CLIENT', info: 'FARINE', debit: 40000, credit: 0, solde: 13192570.27 },
            { ref: 'CC04/02096/26', date: '12/12/2026 10:27', tiers: 'LEBBIHI AHMED', motif: 'ENC CLIENT', info: 'FARINE', debit: 60000, credit: 0, solde: 13252570.27 },
            { ref: 'CC04/02097/26', date: '12/12/2026 10:28', tiers: 'BEKKACHE HAKIM', motif: 'ENC CLIENT', info: 'FARINE', debit: 20000, credit: 0, solde: 13272570.27 },
            { ref: 'CC04/02098/26', date: '12/12/2026 10:28', tiers: 'MEHIRA OUSEMA', motif: 'ENC CLIENT', info: 'FARINE', debit: 20000, credit: 0, solde: 13292570.27 },
            { ref: 'CC04/02099/26', date: '12/12/2026 10:29', tiers: 'GHAOUI IMANE', motif: 'ENC CLIENT', info: 'FARINE', debit: 100000, credit: 0, solde: 13392570.27 },
            { ref: 'CC04/02100/26', date: '12/12/2026 10:30', tiers: 'BENHARZALLAH DJAMEL', motif: 'ENC CLIENT', info: 'FARINE', debit: 41000, credit: 0, solde: 13433570.27 },
            { ref: 'CC04/02101/26', date: '12/12/2026 11:23', tiers: 'DEGHAMNA TOUFIK', motif: 'ENC CLIENT', info: 'FARINE', debit: 66000, credit: 0, solde: 13499570.27 },
            { ref: 'CC04/02102/26', date: '12/12/2026 11:24', tiers: 'GUEBAILIA FATMA', motif: 'ENC CLIENT', info: 'FARINE', debit: 41000, credit: 0, solde: 13540570.27 },
            { ref: 'CC04/02103/26', date: '12/12/2026 11:25', tiers: 'SAHOUI SAMIR', motif: 'ENC CLIENT', info: 'FARINE', debit: 20500, credit: 0, solde: 13561070.27 },
            { ref: 'CC04/01062/26', date: '12/12/2026 11:43', tiers: 'ZAGHDOUDI ABDRAHIM', motif: 'ACHAT PRODOUITS QUINCAILLERIES', info: 'ACHAT BAGUETTES RUTILES// 4500.00 + PEIBTURE VINYL BLANC 25 KG // 7800.00 DA', debit: 0, credit: 12300, solde: 13548770.27 },
            { ref: 'CC04/01063/26', date: '12/12/2026 13:45', tiers: 'HACHOUF OMRANE', motif: 'RENDEMENT', info: 'RENDEMENT POUR 16 OUVRES VEND 11/12/2026 [1500.00 DA]', debit: 0, credit: 24000, solde: 13524770.27 },
            { ref: 'CC04/01064/26', date: '12/12/2026 13:45', tiers: 'HACHOUF OMRANE', motif: 'RENDEMENT', info: 'RENDEMENT POUR 11 OUVRES VEN 11/12/2026 [2000.00 DA] GROUPE 02', debit: 0, credit: 22000, solde: 13502770.27 },
            { ref: 'CC04/01065/26', date: '12/12/2026 13:46', tiers: 'HACHOUF OMRANE', motif: 'RENDEMENT', info: 'RENDEMENT POUR 08 OUVRES VEN 11/12/2026 [2000.00DA] GROUPE 03', debit: 0, credit: 16000, solde: 13486770.27 },
            { ref: 'CC04/02104/26', date: '12/12/2026 13:55', tiers: 'DIVERS CLIENTS', motif: 'ENC CLIENT', info: 'FARINE', debit: 900, credit: 0, solde: 13487670.27 },
          ],
        },
        {
          code: 'CC05-C-REGIE',
          label: 'CAISSE RÉGIE',
          solde_initial: 5789633.00,
          total_recette: 58146.00,
          total_depense: 0,
          solde_final: 5847779.00,
          transactions: [
            { ref: 'CC05/00368/26', date: '12/12/2026 10:31', tiers: 'RAMDANI WELID', motif: 'ENC CLIENT', info: 'SON', debit: 19382, credit: 0, solde: 5809015.00 },
            { ref: 'CC05/00369/26', date: '12/12/2026 10:33', tiers: 'HENNAD ALLI', motif: 'ENC CLIENT', info: 'SON', debit: 19382, credit: 0, solde: 5828397.00 },
            { ref: 'CC05/00370/26', date: '12/12/2026 10:34', tiers: 'SEBATA SALIH', motif: 'ENC CLIENT', info: 'SON', debit: 19382, credit: 0, solde: 5847779.00 },
          ],
        },
      ],
    },
    {
      key: 'conserverie',
      name: 'CONSERVERIE ALIMENTAIRE',
      solde_initial: 96350191.54,
      total_recette: 0,
      total_depense: 0,
      solde_final: 96350191.54,
      balance: 0,
      comptes: [
        { code: 'DC04-PRINCIPALE', label: 'CAISSE PRINCIPALE', solde_initial: 94820165.60, total_recette: 0, total_depense: 0, solde_final: 94820165.60, transactions: [] },
        { code: 'DC05-REGIE', label: 'CAISSE RÉGIE', solde_initial: 1530025.94, total_recette: 0, total_depense: 0, solde_final: 1530025.94, transactions: [] },
      ],
    },
    {
      key: 'minoterie_abid',
      name: 'MINOTERIE ABID',
      solde_initial: 6724785.50,
      total_recette: 89514.00,
      total_depense: 0,
      solde_final: 6814299.50,
      balance: 0,
      comptes: [
        {
          code: 'DC05-C-REGIE',
          label: 'CAISSE RÉGIE',
          solde_initial: 6724785.50,
          total_recette: 89514.00,
          total_depense: 0,
          solde_final: 6814299.50,
          transactions: [
            { ref: 'DC05/00361/26', date: '12/12/2026 10:41', tiers: 'MANSOURI MAWLOUD', motif: 'ENC CLIENT', info: 'FARINE', debit: 50750, credit: 0, solde: 6775535.50 },
            { ref: 'DC05/00362/26', date: '12/12/2026 10:42', tiers: 'ARAR ABD EL KADER', motif: 'ENC CLIENT', info: 'SON', debit: 19382, credit: 0, solde: 6794917.50 },
            { ref: 'DC05/00363/26', date: '12/12/2026 10:43', tiers: 'BELHACENE FOUZI', motif: 'ENC CLIENT', info: 'SON', debit: 19382, credit: 0, solde: 6814299.50 },
          ],
        },
      ],
    },
    {
      key: 'agrosati',
      name: 'AGROSATI',
      solde_initial: 3080196.27,
      total_recette: 2670092.04,
      total_depense: 2670092.04,
      solde_final: 3080196.27,
      balance: 0,
      comptes: [
        { code: 'AC04-PRINCIPALE', label: 'CAISSE PRINCIPALE', solde_initial: 2645503.90, total_recette: 0, total_depense: 0, solde_final: 2645503.90, transactions: [] },
        {
          code: 'AC05-REGIE',
          label: 'CAISSE RÉGIE',
          solde_initial: 434692.37,
          total_recette: 2670092.04,
          total_depense: 2670092.04,
          solde_final: 434692.37,
          transactions: [
            { ref: 'AC05/00017/26', date: '12/12/2026 8:05', tiers: 'ABIDI MOHAMED MINOTERIE', motif: 'ENC CLIENT', info: 'REGLE FACTURE N°0161-0162/26', debit: 1097927.65, credit: 0, solde: 1532620.02 },
            { ref: 'AC05/00018/26', date: '12/12/2026 8:06', tiers: 'SARL GROUPE ABIDI', motif: 'ENC CLIENT', info: 'REGLE FACTURE N°0159-0160/26', debit: 1572164.39, credit: 0, solde: 3104784.41 },
            { ref: 'AC05/00028/26', date: '12/12/2026 8:08', tiers: 'SARL GROUPE ABIDI', motif: 'REMBOURSEMENT CREDIT', info: 'REMBOURSEMENT ALIMENTATION CAISSE AGROSATI PAR GROUPE ABIDI DU 29/04/2026', debit: 0, credit: 2670092.04, solde: 434692.37 },
          ],
        },
      ],
    },
    {
      key: 'bbh_metal',
      name: 'BBH METAL',
      solde_initial: 2559850.04,
      total_recette: 272000.00,
      total_depense: 22000.00,
      solde_final: 2809850.04,
      balance: 0,
      comptes: [
        {
          code: 'C04-C-PRINCIPALE',
          label: 'CAISSE PRINCIPALE',
          solde_initial: 2550754.29,
          total_recette: 250000,
          total_depense: 0,
          solde_final: 2800754.29,
          transactions: [
            { ref: 'C04/00015/26', date: '12/12/2026 14:35', tiers: 'BEJIRI AMMAR', motif: 'ENC CLIENT', info: '/', debit: 250000, credit: 0, solde: 2800754.29 },
          ],
        },
        {
          code: 'C05-C-REGIE',
          label: 'CAISSE RÉGIE',
          solde_initial: 9095.75,
          total_recette: 22000,
          total_depense: 22000,
          solde_final: 9095.75,
          transactions: [
            { ref: 'C05/00010/26', date: '12/12/2026 14:36', tiers: 'BELKAMEL ABDERRAHMAN', motif: 'REMBOURSSEMENT AVANCE SUR SALAIRE', info: '/', debit: 22000, credit: 0, solde: 31095.75 },
            { ref: 'C05/00021/26', date: '12/12/2026 14:37', tiers: 'BELKAMEL ABDERRAHMAN', motif: 'AVANCE SUR SALAIRE', info: '/', debit: 0, credit: 22000, solde: 9095.75 },
          ],
        },
      ],
    },
    {
      key: 'transport',
      name: 'TRANSPORT',
      solde_initial: 687700.12,
      total_recette: 0,
      total_depense: 567500.00,
      solde_final: 120200.12,
      balance: 0,
      comptes: [
        {
          code: 'EC04-C-PRINCIPALE',
          label: 'CAISSE PRINCIPALE',
          solde_initial: 639854.91,
          total_recette: 0,
          total_depense: 567500,
          solde_final: 72354.91,
          transactions: [
            { ref: 'EC04/00281/26', date: '12/12/2026 9:46', tiers: 'DIVER FOURNISSEUR', motif: 'ACHAT PIECES DE RECHANGE ET REPARATION', info: "2 BONS D'ACHAT POMPE A GASOIL + MEMBRANE PAR AID AMEUR", debit: 0, credit: 2500, solde: 637354.91 },
            { ref: 'EC04/00282/26', date: '12/12/2026 11:07', tiers: 'BOUZID LE MECANICIEN', motif: 'FOND', info: 'AVANCE SUR MISSION DEPUIS LE 24/03/2026 (FOND DE ROULEMENT/ REPARATIONCAMION EN PANNE)', debit: 0, credit: 100000, solde: 537354.91 },
            { ref: 'EC04/00283/26', date: '12/12/2026 11:08', tiers: 'AMER AID', motif: 'FOND', info: 'AVANCE SUR MISSION (AMER ET BOUZID) DEPUIS LE14/06/2026 (FOND DE ROULEMENT/ ACHAT PIECES DE RECHANGE + REPARATION DES VHCL EN PANNE)', debit: 0, credit: 200000, solde: 337354.91 },
            { ref: 'EC04/00284/26', date: '12/12/2026 11:09', tiers: 'AMER AID', motif: 'FOND', info: 'AVANCE SUR MISSION DEPUIS LE09/07/2026 (FOND DE ROULEMENT/ ACHAT PIECES DE RECHANGE + REPARATION MECANICIEN)', debit: 0, credit: 200000, solde: 137354.91 },
            { ref: 'EC04/00285/26', date: '12/12/2026 11:10', tiers: 'AMER AID', motif: 'FOND', info: 'AVANCE SUR MISSION DEPUIS LE28/09/2026 (FOND DE ROULEMENT/ ACHAT PIECES DE RECHANGE + REPARATIONSEMIE REMORQUE HAMLAOUI AHMED)', debit: 0, credit: 65000, solde: 72354.91 },
          ],
        },
        { code: 'EC05-C-REGIE', label: 'CAISSE RÉGIE', solde_initial: 47845.21, total_recette: 0, total_depense: 0, solde_final: 47845.21, transactions: [] },
      ],
    },
    {
      key: 'mgk',
      name: 'MGK',
      solde_initial: 230357.82,
      total_recette: 0,
      total_depense: 2000.00,
      solde_final: 228357.82,
      balance: 0,
      comptes: [
        {
          code: 'C04-C-PRINCIPALE',
          label: 'CAISSE PRINCIPALE',
          solde_initial: 160343.66,
          total_recette: 0,
          total_depense: 2000,
          solde_final: 158343.66,
          transactions: [
            { ref: 'C04/00098/26', date: '12/12/2026 14:27', tiers: 'ELDAIH KAREM', motif: 'FRAIS MISSION', info: 'REG FRAI DEJEUNER + FRAI DE TRANSPORT (ALLER+ RETOUR) BEN HACENE OUALID + BOUALLEG BACHIR (mission 13/12/2026)', debit: 0, credit: 2000, solde: 158343.66 },
          ],
        },
        { code: 'C05-C-REGIE', label: 'CAISSE RÉGIE', solde_initial: 70014.16, total_recette: 0, total_depense: 0, solde_final: 70014.16, transactions: [] },
      ],
    },
    {
      key: 'bascule',
      name: 'BASCULE',
      solde_initial: 320475.00,
      total_recette: 1950.00,
      total_depense: 0,
      solde_final: 322425.00,
      balance: 0,
      comptes: [
        {
          code: 'C04-C-PRINCIPALE',
          label: 'CAISSE PRINCIPALE',
          solde_initial: 320475.00,
          total_recette: 1950,
          total_depense: 0,
          solde_final: 322425.00,
          transactions: [
            { ref: 'C04/00314/26', date: '12/12/2026 13:51', tiers: 'MEHAL AIN ABD ERAHMEN', motif: 'BASCULE', info: '/', debit: 1950, credit: 0, solde: 322425.00 },
          ],
        },
        { code: 'C05-C-REGIE', label: 'CAISSE RÉGIE', solde_initial: 0, total_recette: 0, total_depense: 0, solde_final: 0, transactions: [] },
      ],
    },
    {
      key: 'bbh_plast',
      name: 'BBH PLAST',
      solde_initial: 35221.79,
      total_recette: 0,
      total_depense: 0,
      solde_final: 35221.79,
      balance: 0,
      comptes: [
        { code: 'C04-C-PRINCIPALE', label: 'CAISSE PRINCIPALE', solde_initial: 27952.99, total_recette: 0, total_depense: 0, solde_final: 27952.99, transactions: [] },
        { code: 'C05-C-REGIE', label: 'CAISSE RÉGIE', solde_initial: 7268.80, total_recette: 0, total_depense: 0, solde_final: 7268.80, transactions: [] },
      ],
    },
  ],
};

const DEMO_ACCOUNTS = {
  analyst: { email: 'analyste@abidi.demo', password: 'demo1234', full_name: 'Analyste ABIDI', role: 'ANALYST' },
  manager: { email: 'manager@abidi.demo', password: 'demo1234', full_name: 'Manager ABIDI', role: 'MANAGER' },
};

// ── Formatters ──────────────────────────────────────────────────────────────

const fmoney = (n) => {
  if (n == null || isNaN(n)) return '—';
  return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n)) + ' DA';
};
const fnum = (n) => {
  if (n == null || isNaN(n)) return '—';
  return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n));
};
const fshort = (n) => {
  if (!n) return '0';
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + ' Mrd';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + ' M';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(0) + ' k';
  return String(n);
};

// ── Colors ──────────────────────────────────────────────────────────────────

const C = { red: '#7a3024', gold: '#c99715', green: '#3f6f68', blue: '#2d5f8a', ink: '#272321', muted: '#8f847c' };

const ENTITY_COLORS = {
  groupe_minoterie: '#7a3024',
  conserverie:      '#3f6f68',
  minoterie_abid:   '#8a4a2a',
  agrosati:         '#5a7a3a',
  bbh_metal:        '#2d4a7a',
  transport:        '#4a5a6a',
  mgk:              '#6a3a7a',
  bascule:          '#3a6080',
  bbh_plast:        '#2a7a6a',
};

// ── Sub-components ──────────────────────────────────────────────────────────

function TresBrand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'compact' : ''}`}>
      <div className="brand-mark" style={{ background: 'rgba(255,255,255,.96)' }}>
        <img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" />
      </div>
      <div>
        <span>GROUPE ABIDI</span>
        <strong>Trésorerie · Suivi Financier</strong>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, money = false }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => (
        <span key={item.dataKey} style={{ color: item.color }}>
          {item.name}: {money ? fmoney(item.value) : fshort(item.value)}
        </span>
      ))}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, sub, tone = '', up }) {
  return (
    <article className={`tres-kpi tone-${tone}`}>
      <span className="tres-kpi-icon"><Icon size={20} /></span>
      <div className="tres-kpi-body">
        <small>{label}</small>
        <strong>{value}</strong>
        {sub != null && (
          <em className={up === true ? 'up' : up === false ? 'down' : ''}>
            {up === true && <ArrowUpRight size={11} />}
            {up === false && <ArrowDownRight size={11} />}
            {sub}
          </em>
        )}
      </div>
    </article>
  );
}

// Compact clickable card shown on the main entity grid
function EntitySummaryCard({ entity, color, onClick }) {
  const hasActivity = entity.total_recette > 0 || entity.total_depense > 0;
  const txCount = entity.comptes.reduce((s, c) => s + c.transactions.length, 0);
  return (
    <button className="ent-sum-card" style={{ '--ec': color }} onClick={onClick}>
      <div className="ent-sum-left">
        <span className="ent-sum-icon"><Building2 size={18} /></span>
        <div className="ent-sum-info">
          <strong>{entity.name}</strong>
          <small>{entity.comptes.length} compte{entity.comptes.length > 1 ? 's' : ''} · {txCount} op.</small>
        </div>
      </div>
      <div className="ent-sum-right">
        <span className="ent-sum-sf">{fshort(entity.solde_final)} DA</span>
        {hasActivity && (
          <div className="ent-sum-flows">
            {entity.total_recette > 0 && <span className="pos">+{fshort(entity.total_recette)}</span>}
            {entity.total_depense > 0 && <span className="neg">−{fshort(entity.total_depense)}</span>}
          </div>
        )}
        <ChevronRight size={15} className="ent-sum-arrow" />
      </div>
    </button>
  );
}

function BrouillardTable({ entity }) {
  const [activeCompte, setActiveCompte] = useState(0);
  const [hidden, setHidden] = useState(false);
  const compte = entity.comptes[activeCompte];

  if (!compte) {
    return (
      <article className="panel table-panel tres-table-panel">
        <header className="panel-header table-panel-header">
          <div><span>Brouillard</span><h2>{entity.name}</h2></div>
        </header>
        <div style={{ padding: '32px', textAlign: 'center', color: '#999', fontSize: 14 }}>
          Aucun compte disponible — le PDF n'a pas pu être lu correctement.
        </div>
      </article>
    );
  }

  return (
    <article className="panel table-panel tres-table-panel">
      <header className="panel-header table-panel-header">
        <div>
          <span>Brouillard</span>
          <h2>{entity.name}</h2>
        </div>
        <div className="table-header-actions">
          <div className="tres-compte-tabs">
            {entity.comptes.map((c, i) => (
              <button key={c.code} className={i === activeCompte ? 'active' : ''} onClick={() => setActiveCompte(i)}>
                {c.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setHidden((v) => !v)} aria-expanded={!hidden}>
            {hidden ? <Eye size={15} /> : <EyeOff size={15} />}
            <span>{hidden ? 'Afficher' : 'Masquer'}</span>
          </button>
        </div>
      </header>
      {!hidden && (
        <>
          <div className="tres-compte-summary">
            <span>Solde initial : <strong>{fmoney(compte.solde_initial)}</strong></span>
            <span className="pos">Recettes : <strong>+{fmoney(compte.total_recette)}</strong></span>
            <span className="neg">Dépenses : <strong>-{fmoney(compte.total_depense)}</strong></span>
            <span>Solde final : <strong>{fmoney(compte.solde_final)}</strong></span>
          </div>
          <div className="table-scroll">
            {compte.transactions.length ? (
              <table>
                <thead>
                  <tr>
                    <th>N° RECU</th><th>Date</th><th>Tiers</th><th>Motif</th><th>Information</th>
                    <th className="num">Débit</th><th className="num">Crédit</th><th className="num">Solde</th>
                  </tr>
                </thead>
                <tbody>
                  {compte.transactions.map((t, i) => (
                    <tr key={i}>
                      <td><code>{t.ref}</code></td>
                      <td>{t.date}</td>
                      <td>{t.tiers}</td>
                      <td><span className={`motif-pill ${t.motif === 'ENC CLIENT' ? 'enc' : 'dep'}`}>{t.motif}</span></td>
                      <td>{t.info}</td>
                      <td className="num pos">{t.debit ? fmoney(t.debit) : '—'}</td>
                      <td className="num neg">{t.credit ? fmoney(t.credit) : '—'}</td>
                      <td className="num">{fmoney(t.solde)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="tres-no-tx">Aucune transaction ce jour sur ce compte.</div>
            )}
          </div>
        </>
      )}
    </article>
  );
}

// Full detail view for one selected entity
function EntityDetailView({ entity, color, trendData = [], onBack }) {
  const net = entity.total_recette - entity.total_depense;

  const motifData = useMemo(() => {
    const map = new Map();
    entity.comptes.forEach((c) => c.transactions.forEach((t) => {
      const key = t.motif || 'AUTRE';
      map.set(key, (map.get(key) || 0) + (t.debit || t.credit || 0));
    }));
    return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [entity]);

  const compteBarData = entity.comptes.map((c) => ({
    name: c.label,
    Recettes: c.total_recette,
    Dépenses: c.total_depense,
    Solde: c.solde_final,
  }));

  const PIE_COLORS = [color, C.gold, C.blue, '#8f766c', '#6a3a7a', C.green];

  return (
    <div className="tres-detail-view">
      {/* Back + title */}
      <div className="tres-detail-top">
        <button className="tres-back-btn" onClick={onBack}>
          <ArrowLeft size={15} /> Toutes les sociétés
        </button>
        <div className="tres-detail-title">
          <span className="tres-detail-dot" style={{ background: color }} />
          <h1>{entity.name}</h1>
          {entity.balance != null && entity.balance > 0.1 && (
            <span className="tres-balance-pill warn">Écart {fnum(entity.balance)} DA</span>
          )}
        </div>
      </div>

      {/* KPI tiles */}
      <div className="tres-kpi-row tres-detail-kpis">
        <KpiCard icon={Landmark} label="Solde initial" value={fshort(entity.solde_initial) + ' DA'} tone="ink" />
        <KpiCard icon={TrendingUp} label="Recettes du jour" value={'+' + fshort(entity.total_recette) + ' DA'} tone="green" up={true} />
        <KpiCard icon={TrendingDown} label="Dépenses du jour" value={'-' + fshort(entity.total_depense) + ' DA'} tone="red" up={false} />
        <KpiCard icon={Wallet} label="Solde final" value={fshort(entity.solde_final) + ' DA'} tone="ink" />
        <KpiCard icon={Scale} label="Flux net" value={(net >= 0 ? '+' : '') + fshort(net) + ' DA'} tone={net >= 0 ? 'green' : 'red'} />
      </div>

      {/* Trend charts — this entity only */}
      {trendData.length > 0 && (
        <div className="analysis-grid" style={{ marginBottom: 16 }}>
          <article className="panel chart-panel">
            <header className="panel-header">
              <div><span>Évolution</span><h2>Solde — 7 jours</h2></div>
              <small>{entity.name}</small>
            </header>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`fill-${entity.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }} />
                  <Tooltip content={<ChartTooltip money />} />
                  <Area type="monotone" dataKey="total" name="Solde final"
                    stroke={color} strokeWidth={2.5} fill={`url(#fill-${entity.key})`} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="panel chart-panel">
            <header className="panel-header">
              <div><span>Flux</span><h2>Recettes vs Dépenses (7j)</h2></div>
              <small>{entity.name}</small>
            </header>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={trendData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }} />
                  <Tooltip content={<ChartTooltip money />} />
                  <Legend />
                  <Bar dataKey="recettes" name="Recettes" fill={C.green} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="depenses" name="Dépenses" fill={C.red} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </div>
      )}

      {/* Charts row — motif + compte breakdown */}
      {(motifData.length > 0 || entity.comptes.length > 1) && (
        <div className="analysis-grid" style={{ marginBottom: 16 }}>
          {/* Motif pie */}
          {motifData.length > 0 && (
            <article className="panel chart-panel">
              <header className="panel-header">
                <div><span>Répartition</span><h2>Montants par motif</h2></div>
                <small>DA</small>
              </header>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie data={motifData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                      {motifData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip money />} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </article>
          )}

          {/* Per-compte bar */}
          {entity.comptes.length > 1 && (
            <article className="panel chart-panel">
              <header className="panel-header">
                <div><span>Par compte</span><h2>Recettes · Dépenses · Solde</h2></div>
                <small>DA</small>
              </header>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={compteBarData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }} />
                    <Tooltip content={<ChartTooltip money />} />
                    <Legend />
                    <Bar dataKey="Recettes" fill={C.green} radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="Dépenses" fill={C.red} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          )}
        </div>
      )}

      {/* Brouillard */}
      <div className="tres-brouillards">
        <BrouillardTable entity={entity} />
      </div>
    </div>
  );
}

// ── Login ───────────────────────────────────────────────────────────────────

function TresLogin({ busy, onLogin, onBack }) {
  const [error, setError] = useState('');
  const demoLogin = async (kind) => {
    setError('');
    try { await onLogin(DEMO_ACCOUNTS[kind]); }
    catch (err) { setError(err.message || 'Connexion impossible.'); }
  };
  return (
    <main className="login-page">
      {/* Background orbs */}
      <div className="lp-orb lp-orb-1" />
      <div className="lp-orb lp-orb-2" />
      <div className="lp-orb lp-orb-3" />

      {/* Left — branding panel */}
      <div className="lp-brand-panel">
        <div className="lp-brand-inner">
          <div className="lp-logo-wrap">
            <img src="/abidi-logo.png" alt="Groupe ABIDI" className="lp-logo" onError={e => e.target.style.display='none'} />
          </div>
          <h1 className="lp-brand-name">Groupe ABIDI</h1>
          <p className="lp-brand-tagline">Tableau de bord trésorerie</p>
          <div className="lp-brand-divider" />
          <div className="lp-features">
            <div className="lp-feature"><TrendingUp size={14}/><span>Suivi en temps réel</span></div>
            <div className="lp-feature"><Landmark size={14}/><span>Brouillard de caisse</span></div>
            <div className="lp-feature"><Scale size={14}/><span>Rapport caisses physiques</span></div>
            <div className="lp-feature"><ShieldCheck size={14}/><span>Accès sécurisé par rôle</span></div>
          </div>
        </div>
      </div>

      {/* Right — login panel */}
      <div className="lp-login-panel">
        <section className="lp-card">
          <button className="tres-back-btn lp-back" onClick={onBack}>
            <ArrowLeft size={14}/> Portail
          </button>

          <div className="lp-card-eyebrow">
            <ShieldCheck size={15}/> Accès sécurisé
          </div>
          <h2 className="lp-card-title">Connexion</h2>
          <p className="lp-card-sub">Choisissez votre profil d'accès</p>

          <div className="lp-role-list">
            <button className="lp-role-btn" onClick={() => demoLogin('analyst')} disabled={busy}>
              <div className="lp-role-icon lp-role-icon-analyst">
                <UserRound size={22}/>
              </div>
              <div className="lp-role-text">
                <strong>Mon compte</strong>
                <span>Import · Analyse · Saisie</span>
              </div>
              <ChevronRight size={16} className="lp-role-arrow"/>
            </button>

            <button className="lp-role-btn lp-role-btn-manager" onClick={() => demoLogin('manager')} disabled={busy}>
              <div className="lp-role-icon lp-role-icon-manager">
                <LayoutDashboard size={22}/>
              </div>
              <div className="lp-role-text">
                <strong>Manager</strong>
                <span>Consultation · Validation · Export</span>
              </div>
              <ChevronRight size={16} className="lp-role-arrow"/>
            </button>
          </div>

          {busy && (
            <div className="lp-loading">
              <div className="lp-spinner"/> Connexion en cours…
            </div>
          )}

          {error && <div className="form-error">{error}</div>}

          <div className="lp-card-footer">
            <span>Trésorerie ABIDI · Données locales</span>
          </div>
        </section>
      </div>
    </main>
  );
}

// ── Local storage helpers ────────────────────────────────────────────────────

const LS_ENTITIES   = 'tres_entities';    // { [key]: entityData }
const LS_TRENDS     = 'tres_trends';      // { [key]: TrendPoint[] }
const LS_COLORS     = 'tres_colors';      // { [key]: colorHex }
const LS_LAST_DATE  = 'tres_last_date';
const LS_CAISSES    = 'tres_caisses_manager'; // CaisseManagerReport[]

const COLOR_POOL = [
  '#7a3024','#3f6f68','#8a4a2a','#5a7a3a','#2d4a7a',
  '#4a5a6a','#6a3a7a','#3a6080','#2a7a6a','#7a5a2a',
  '#5a2a7a','#2a7a4a','#7a2a5a','#4a7a2a','#2a4a7a',
];

function loadStore(key) {
  try {
    const v = localStorage.getItem(key);
    if (!v) return null;
    const parsed = JSON.parse(v);
    if (!parsed || typeof parsed !== 'object') return null;
    if (Array.isArray(parsed) ? parsed.length === 0 : Object.keys(parsed).length === 0) return null;
    return parsed;
  } catch { return null; }
}
function saveStore(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function assignColor(key, colorMap) {
  if (colorMap[key]) return colorMap[key];
  const usedCount = Object.keys(colorMap).length;
  return COLOR_POOL[usedCount % COLOR_POOL.length];
}

function parseDateLabel(reportDate) {
  if (!reportDate) return '??/??';
  if (/^\d{4}-\d{2}-\d{2}/.test(reportDate)) {
    const [, m, d] = reportDate.slice(0, 10).split('-');
    return `${d}/${m}`;
  }
  return reportDate.slice(0, 5);
}

function toIsoDate(reportDate) {
  if (!reportDate) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(reportDate)) return reportDate.slice(0, 10);
  const parts = reportDate.split('/');
  if (parts.length >= 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  if (parts.length === 2) {
    const y = new Date().getFullYear();
    return `${y}-${parts[1]}-${parts[0]}`;
  }
  return null;
}

function mergeImportedJson(json, entitiesMap, trendsMap, colorsMap) {
  if (json.schema !== 'treasury-v1') return { error: 'Format JSON invalide (schema manquant).' };
  const key = json.key;
  if (!key) return { error: 'Clé société manquante.' };

  const dateLabel = parseDateLabel(json.report_date);

  const newEntities = { ...entitiesMap, [key]: {
    key,
    name: json.name,
    solde_initial: json.solde_initial ?? 0,
    total_recette: json.total_recette ?? 0,
    total_depense: json.total_depense ?? 0,
    solde_final: json.solde_final ?? 0,
    balance: json.balance ?? 0,
    comptes: json.comptes || [],
    report_date: dateLabel,
  }};

  // Append trend point (avoid duplicate for same date)
  const prevTrend = (trendsMap[key] || []).filter(p => p.date !== dateLabel);
  const newTrends = {
    ...trendsMap,
    [key]: [...prevTrend, {
      date: dateLabel,
      total:    json.solde_final    ?? 0,
      recettes: json.total_recette  ?? 0,
      depenses: json.total_depense  ?? 0,
    }].sort((a, b) => a.date.localeCompare(b.date)).slice(-30),
  };

  // Assign color if new
  const color = assignColor(key, colorsMap);
  const newColors = { ...colorsMap, [key]: color };

  return { newEntities, newTrends, newColors, isNew: !entitiesMap[key] };
}

// ── Caisse Manager Section ───────────────────────────────────────────────────

const CM_COLORS = ['#7a3024','#3f6f68','#2d5f8a','#8a4a2a','#5a7a3a','#4a3a7a','#3a6080','#6a7a2a','#7a4a60','#2a6a5a'];

function EcartBadge({ ecart }) {
  const abs = Math.abs(ecart);
  if (ecart === 0) return <span className="cm-badge ok">✓ Équilibré</span>;
  if (abs <= 100) return <span className="cm-badge warn">≈ {fnum(ecart)}</span>;
  return <span className="cm-badge err">⚠ {fnum(ecart)}</span>;
}

function CaisseManagerSection({ reports }) {
  const [selectedDate, setSelectedDate] = useState(() => reports[reports.length - 1]?.report_date || null);
  const [expanded, setExpanded] = useState(false);
  const report = reports.find(r => r.report_date === selectedDate) || reports[reports.length - 1];
  if (!report) return null;

  const lignes = report.lignes || [];
  const anomalies = lignes.filter(l => Math.abs(l.ecart) > 100);
  const balanced  = lignes.filter(l => l.ecart === 0);
  const ecartOk   = Math.abs(report.total_ecart) <= 100;

  // Chart 1 — solde physique breakdown by société (horizontal bar)
  const breakdownData = [...lignes]
    .sort((a, b) => b.solde_caisses - a.solde_caisses)
    .map((l, i) => ({
      name: l.societe.length > 18 ? l.societe.slice(0, 17) + '…' : l.societe,
      fullName: l.societe,
      physique: l.solde_caisses,
      logiciel: l.logiciel,
      fill: CM_COLORS[i % CM_COLORS.length],
    }));

  // Chart 2 — % deviation: (physique - logiciel) / logiciel * 100
  const deviationData = [...lignes]
    .map((l, i) => {
      const pct = l.logiciel !== 0 ? ((l.solde_caisses - l.logiciel) / l.logiciel) * 100 : 0;
      return {
        name: l.societe.length > 16 ? l.societe.slice(0, 15) + '…' : l.societe,
        fullName: l.societe,
        pct: parseFloat(pct.toFixed(3)),
        ecart: l.ecart,
        fill: Math.abs(l.ecart) <= 100 ? '#3f6f68' : '#7a3024',
      };
    })
    .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));

  // Chart 3 — écart per société (all, 0 shown as green dot)
  const ecartData = [...lignes].map((l, i) => ({
    name: l.societe.length > 14 ? l.societe.slice(0, 13) + '…' : l.societe,
    fullName: l.societe,
    ecart: l.ecart,
    absEcart: Math.abs(l.ecart),
    fill: Math.abs(l.ecart) <= 100 ? '#3f6f68' : '#7a3024',
  })).filter(d => d.ecart !== 0);

  // Pie — coffre vs fonds roulement split
  const pieData = [
    { name: 'Coffre', value: report.total_coffre, fill: '#7a3024' },
    { name: 'F. Roulement', value: report.total_fonds_roulement, fill: '#c99715' },
  ].filter(d => d.value > 0);

  const CustomTooltipMoney = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="cm-tooltip">
        <div className="cm-tooltip-title">{payload[0]?.payload?.fullName || label}</div>
        {payload.map((p, i) => (
          <div key={i} className="cm-tooltip-row">
            <span style={{ color: p.fill || p.color }}>{p.name}</span>
            <span>{fmoney(p.value)}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="caisse-mgr-section">

      {/* ── Header ── */}
      <div className="caisse-mgr-header" style={{ cursor: 'pointer' }} onClick={() => setExpanded(v => !v)}>
        <div className="caisse-mgr-header-left">
          <span className="caisse-mgr-eyebrow"><Landmark size={13} /> Rapport Caisses Manager</span>
          <h2 className="caisse-mgr-title">Contrôle des caisses physiques</h2>
          <p className="caisse-mgr-subtitle">{lignes.length} sociétés · {report.report_date}</p>
        </div>
        <div className="caisse-mgr-header-right" onClick={e => e.stopPropagation()}>
          {reports.length > 1 && expanded && (
            <div className="tres-date-select-wrap">
              <select className="tres-date-select" value={selectedDate || ''} onChange={e => setSelectedDate(e.target.value)}>
                {[...reports].reverse().map(r => (
                  <option key={r.report_date} value={r.report_date}>
                    {r.report_date}{r === reports[reports.length - 1] ? '  ✓ Dernier' : ''}
                  </option>
                ))}
              </select>
              <CalendarDays size={14} className="tres-date-select-icon" />
            </div>
          )}
          <div className={`cm-health-badge ${ecartOk ? 'ok' : 'err'}`}>
            {ecartOk ? '✓ Équilibrées' : `⚠ ${anomalies.length} anomalie${anomalies.length > 1 ? 's' : ''}`}
          </div>
          <button className="cm-toggle-btn" onClick={e => { e.stopPropagation(); setExpanded(v => !v); }}
            title={expanded ? 'Masquer' : 'Afficher'}>
            {expanded ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{expanded ? 'Masquer' : 'Afficher'}</span>
          </button>
        </div>
      </div>

      {/* ── Collapsible body ── */}
      {expanded && <div className="cm-body">

      {/* ── KPI Row ── */}
      <div className="cm-kpi-row">
        <div className="cm-kpi cm-kpi-main">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#7a3024,#b04030)' }}>
            <Landmark size={18} />
          </div>
          <div>
            <span>Coffre total</span>
            <strong>{fshort(report.total_coffre)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-main">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#c99715,#a07808)' }}>
            <Wallet size={18} />
          </div>
          <div>
            <span>F. de Roulement</span>
            <strong>{fshort(report.total_fonds_roulement)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-accent">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#3f6f68,#2a5048)' }}>
            <Scale size={18} />
          </div>
          <div>
            <span>Solde physique</span>
            <strong>{fshort(report.total_solde_caisses)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-main">
          <div className="cm-kpi-icon" style={{ background: 'linear-gradient(135deg,#2d5f8a,#1d4060)' }}>
            <LayoutDashboard size={18} />
          </div>
          <div>
            <span>Solde Logiciel</span>
            <strong>{fshort(report.total_logiciel)}</strong>
            <small>DA</small>
          </div>
        </div>
        <div className={`cm-kpi ${ecartOk ? 'cm-kpi-ok' : 'cm-kpi-err'}`}>
          <div className="cm-kpi-icon" style={{ background: ecartOk ? 'linear-gradient(135deg,#3f6f68,#2a5048)' : 'linear-gradient(135deg,#7a3024,#b04030)' }}>
            {ecartOk ? <CheckCircle2 size={18} /> : <Info size={18} />}
          </div>
          <div>
            <span>Écart global</span>
            <strong>{fshort(Math.abs(report.total_ecart))}</strong>
            <small>{report.total_ecart >= 0 ? '▲ excédent' : '▼ déficit'}</small>
          </div>
        </div>
        <div className="cm-kpi cm-kpi-stat">
          <div className="cm-stat-row"><span>{balanced.length}</span><small>équilibrées</small></div>
          <div className="cm-stat-divider" />
          <div className="cm-stat-row err"><span>{anomalies.length}</span><small>anomalies</small></div>
        </div>
      </div>

      {/* ── Charts Grid ── */}
      <div className="cm-charts-grid">

        {/* Chart 1 — Solde physique par société (horizontal + value labels) */}
        <div className="cm-chart-card cm-chart-wide">
          <div className="cm-chart-title"><span>Solde physique par société</span><small>DA</small></div>
          <ResponsiveContainer width="100%" height={Math.max(160, lignes.length * 38)}>
            <BarChart data={breakdownData} layout="vertical" margin={{ left: 8, right: 90, top: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5ddd4" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#8f847c' }} tickFormatter={v => fshort(v)} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#272321', fontWeight: 600 }} width={140} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltipMoney />} />
              <Bar dataKey="physique" name="Solde physique" radius={[0, 5, 5, 0]} barSize={20}
                label={{ position: 'right', formatter: v => fshort(v), fontSize: 10, fill: '#5a4f47', fontWeight: 700 }}>
                {breakdownData.map((e, i) => <Cell key={i} fill={e.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 2 — Écart % vs logiciel (shows who is off-balance) */}
        <div className="cm-chart-card">
          <div className="cm-chart-title">
            <span>Écart physique / logiciel</span>
            <small>% déviation</small>
          </div>
          {deviationData.every(d => d.pct === 0) ? (
            <div className="cm-chart-allok">
              <CheckCircle2 size={28} color="#3f6f68" />
              <span>Toutes les caisses sont équilibrées</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={deviationData} layout="vertical" margin={{ left: 8, right: 60, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ddd4" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fill: '#8f847c' }}
                  tickFormatter={v => v.toFixed(2) + '%'} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#272321' }} width={120} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v, name, props) => [
                  `${v > 0 ? '+' : ''}${v.toFixed(3)}% · ${fnum(props.payload.ecart)} DA`,
                  'Écart'
                ]} labelFormatter={(_,p) => p[0]?.payload?.fullName || ''} />
                <ReferenceLine x={0} stroke="#aaa" strokeWidth={1.5} />
                <Bar dataKey="pct" name="% Écart" radius={[0, 4, 4, 0]} barSize={18}
                  label={{ position: 'right', formatter: v => (v > 0 ? '+' : '') + v.toFixed(2) + '%', fontSize: 9, fill: '#5a4f47', fontWeight: 700 }}>
                  {deviationData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 3 — Écarts absolus par société, or coffre/roulement pie */}
        {ecartData.length > 0 ? (
          <div className="cm-chart-card">
            <div className="cm-chart-title"><span>Écarts absolus</span><small>DA</small></div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={ecartData} layout="vertical" margin={{ left: 8, right: 70, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ddd4" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fill: '#8f847c' }} tickFormatter={v => fshort(Math.abs(v))} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#272321' }} width={110} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v, name, p) => [fnum(v) + ' DA', 'Écart']} labelFormatter={(_,p) => p[0]?.payload?.fullName || ''} />
                <ReferenceLine x={0} stroke="#aaa" strokeWidth={1.5} />
                <Bar dataKey="ecart" name="Écart" radius={[0, 4, 4, 0]} barSize={18}
                  label={{ position: 'right', formatter: v => (v > 0 ? '+' : '') + fnum(v), fontSize: 9, fill: '#5a4f47', fontWeight: 700 }}>
                  {ecartData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : pieData.length > 1 ? (
          <div className="cm-chart-card">
            <div className="cm-chart-title"><span>Répartition coffre / roulement</span></div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  dataKey="value" nameKey="name" paddingAngle={3}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}>
                  {pieData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                </Pie>
                <Tooltip formatter={v => [fmoney(v)]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </div>

      {/* ── Detail Table ── */}
      <div className="cm-table-wrap">
        <div className="cm-table-header">
          <span>Détail par société</span>
          {anomalies.length > 0 && (
            <span className="cm-table-alert">
              <Info size={12} /> {anomalies.length} ligne{anomalies.length > 1 ? 's' : ''} avec écart significatif
            </span>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="caisse-mgr-table">
            <thead>
              <tr>
                <th>SOCIÉTÉ</th>
                <th className="num">COFFRE</th>
                <th className="num">F. ROULEMENT</th>
                <th className="num">SOLDE PHYSIQUE</th>
                <th className="num">LOGICIEL</th>
                <th className="num">ÉCART</th>
                <th>STATUT</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => {
                const hasAnomaly = Math.abs(l.ecart) > 100;
                return (
                  <tr key={i} className={hasAnomaly ? 'cm-row-alert' : ''}>
                    <td>
                      <div className="cm-societe-cell">
                        <span className="cm-dot" style={{ background: CM_COLORS[i % CM_COLORS.length] }} />
                        <strong>{l.societe}</strong>
                      </div>
                    </td>
                    <td className="num">{fmoney(l.coffre)}</td>
                    <td className="num">{l.fonds_roulement ? fmoney(l.fonds_roulement) : <span style={{color:'#ccc'}}>—</span>}</td>
                    <td className="num">{fmoney(l.solde_caisses)}</td>
                    <td className="num">{fmoney(l.logiciel)}</td>
                    <td className={`num ${hasAnomaly ? 'neg' : 'pos'}`}>
                      {l.ecart !== 0 ? fnum(l.ecart) : <span style={{color:'#ccc'}}>—</span>}
                    </td>
                    <td><EcartBadge ecart={l.ecart} /></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td><strong>TOTAL GÉNÉRAL</strong></td>
                <td className="num"><strong>{fmoney(report.total_coffre)}</strong></td>
                <td className="num"><strong>{fmoney(report.total_fonds_roulement)}</strong></td>
                <td className="num"><strong>{fmoney(report.total_solde_caisses)}</strong></td>
                <td className="num"><strong>{fmoney(report.total_logiciel)}</strong></td>
                <td className={`num ${ecartOk ? 'pos' : 'neg'}`}><strong>{fnum(report.total_ecart)}</strong></td>
                <td><EcartBadge ecart={report.total_ecart} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      </div>}
    </section>
  );
}

// ── Dashboard ────────────────────────────────────────────────────────────────

function TresDashboard({ session, onLogout, onBack }) {
  const [entitiesMap, setEntitiesMap] = useState(() => {
    const stored = loadStore(LS_ENTITIES, null);
    // Fall back to SAMPLE_REPORT on first load
    if (stored) return stored;
    const map = {};
    SAMPLE_REPORT.entities.forEach(e => { map[e.key] = { ...e, report_date: SAMPLE_REPORT.report_date }; });
    return map;
  });
  const [trendsMap, setTrendsMap] = useState(() => {
    const stored = loadStore(LS_TRENDS, null);
    if (stored) return stored;
    return { ...ENTITY_TREND };
  });
  const [colorsMap, setColorsMap] = useState(() => {
    const stored = loadStore(LS_COLORS, null);
    if (stored) return stored;
    return { ...ENTITY_COLORS };
  });
  const [caissesReports, setCaissesReports] = useState(() => loadStore(LS_CAISSES) || []);
  const [selectedEntityKey, setSelectedEntityKey] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null); // null = latest
  const [importToast, setImportToast] = useState(null);
  const importRef = useRef();

  const [cloudLoading, setCloudLoading] = useState(false);
  const isAnalyst = session.role === 'ANALYST';

  // Load from Supabase on mount
  useEffect(() => {
    if (!cloudEnabled) return;
    setCloudLoading(true);
    loadTreasuryReports().then(rows => {
      if (!rows.length) { setCloudLoading(false); return; }
      const newEnt = {};
      const newTrn = {};
      const newCol = {};
      for (const r of rows) {
        const dateLabel = r.report_date;
        if (!newEnt[r.key] || r.report_date_iso > (newEnt[r.key]._iso || '')) {
          newEnt[r.key] = { ...r, _iso: r.report_date_iso };
        }
        if (!newTrn[r.key]) newTrn[r.key] = [];
        const existing = newTrn[r.key].find(p => p.date === dateLabel);
        if (!existing) {
          newTrn[r.key].push({ date: dateLabel, total: r.solde_final, recettes: r.total_recette, depenses: r.total_depense });
        }
        if (!newCol[r.key]) newCol[r.key] = assignColor(r.key, newCol);
      }
      Object.values(newTrn).forEach(arr => arr.sort((a, b) => a.date.localeCompare(b.date)));
      Object.values(newEnt).forEach(e => delete e._iso);
      setEntitiesMap(prev => ({ ...prev, ...newEnt }));
      setTrendsMap(prev => ({ ...prev, ...newTrn }));
      setColorsMap(prev => ({ ...prev, ...newCol }));
      setCloudLoading(false);
    }).catch(() => setCloudLoading(false));
  }, []);

  const handleResetAll = () => {
    if (!window.confirm('Supprimer toutes les données ? Cette action est irréversible.')) return;
    [LS_ENTITIES, LS_TRENDS, LS_COLORS, LS_LAST_DATE, LS_CAISSES].forEach(k => localStorage.removeItem(k));
    setEntitiesMap({});
    setTrendsMap({});
    setColorsMap({});
    setCaissesReports([]);
    setSelectedEntityKey(null);
    setSelectedDate(null);
    if (cloudEnabled) deleteTreasuryReports().catch(() => {});
  };

  // Persist on change
  useEffect(() => { saveStore(LS_ENTITIES, entitiesMap); }, [entitiesMap]);
  useEffect(() => { saveStore(LS_TRENDS, trendsMap); }, [trendsMap]);
  useEffect(() => { saveStore(LS_COLORS, colorsMap); }, [colorsMap]);
  useEffect(() => { saveStore(LS_CAISSES, caissesReports); }, [caissesReports]);

  // All available dates from trend data (sorted)
  const allDates = useMemo(() => {
    const set = new Set();
    Object.values(trendsMap).forEach(arr => arr.forEach(pt => set.add(pt.date)));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [trendsMap]);

  const latestDate = allDates[allDates.length - 1] || null;
  const activeDate = selectedDate || latestDate;

  // Entities for the selected date: use real entity data for latest, reconstruct from trend for historical
  const entities = useMemo(() => {
    if (!activeDate || activeDate === latestDate) {
      return Object.values(entitiesMap).sort((a, b) => b.solde_final - a.solde_final);
    }
    // Historical: reconstruct from trend snapshots
    return Object.entries(trendsMap)
      .map(([key, arr]) => {
        const pt = arr.find(p => p.date === activeDate);
        if (!pt) return null;
        const base = entitiesMap[key] || {};
        return {
          key,
          name: base.name || key,
          solde_initial: 0,
          total_recette: pt.recettes,
          total_depense: pt.depenses,
          solde_final: pt.total,
          balance: 0,
          comptes: [],
          report_date: activeDate,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.solde_final - a.solde_final);
  }, [entitiesMap, trendsMap, activeDate, latestDate]);

  const trendData = useMemo(() => {
    const byDate = {};
    Object.values(trendsMap).forEach(arr => {
      arr.forEach(pt => {
        if (!byDate[pt.date]) byDate[pt.date] = { date: pt.date, total: 0, recettes: 0, depenses: 0 };
        byDate[pt.date].total    += pt.total;
        byDate[pt.date].recettes += pt.recettes;
        byDate[pt.date].depenses += pt.depenses;
      });
    });
    return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  }, [trendsMap]);

  const totalSolde    = entities.reduce((s, e) => s + e.solde_final, 0);
  const totalRecettes = entities.reduce((s, e) => s + e.total_recette, 0);
  const totalDepenses = entities.reduce((s, e) => s + e.total_depense, 0);
  const netFlux = totalRecettes - totalDepenses;

  const lastDate = entities.reduce((d, e) => (!d || e.report_date > d ? e.report_date : d), null) || activeDate || '—';

  const selectedEntity = selectedEntityKey
    ? entitiesMap[selectedEntityKey] || null
    : null;

  const handleImportFiles = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;

    let newEnt = { ...entitiesMap };
    let newTrn = { ...trendsMap };
    let newCol = { ...colorsMap };
    let newCaisses = [...caissesReports];
    let added = 0, updated = 0, caisseAdded = 0, errors = 0;

    for (const file of files) {
      try {
        const text = await file.text();
        const json = JSON.parse(text);

        // Caisse Manager report
        if (json.schema === 'caisse-manager-v1') {
          const dateLabel = parseDateLabel(json.report_date);
          const without = newCaisses.filter(r => r.report_date !== dateLabel);
          newCaisses = [...without, { ...json, report_date: dateLabel }]
            .sort((a, b) => a.report_date.localeCompare(b.report_date));
          caisseAdded++;
          continue;
        }

        const result = mergeImportedJson(json, newEnt, newTrn, newCol);
        if (result.error) { errors++; continue; }
        newEnt = result.newEntities;
        newTrn = result.newTrends;
        newCol = result.newColors;
        result.isNew ? added++ : updated++;
      } catch { errors++; }
    }

    setEntitiesMap(newEnt);
    setTrendsMap(newTrn);
    setColorsMap(newCol);
    setCaissesReports(newCaisses);

    // Sync imported entities to Supabase
    if (cloudEnabled) {
      for (const file of files) {
        try {
          const text = await file.text();
          const json = JSON.parse(text);
          if (json.schema === 'treasury-v1' && json.key) {
            const iso = toIsoDate(json.report_date);
            if (iso) upsertTreasuryReport(json, iso).catch(() => {});
          }
        } catch {}
      }
    }

    const parts = [];
    if (added)       parts.push(`${added} nouvelle${added > 1 ? 's' : ''} société${added > 1 ? 's' : ''}`);
    if (updated)     parts.push(`${updated} mise${updated > 1 ? 's' : ''} à jour`);
    if (caisseAdded) parts.push(`${caisseAdded} rapport caisses`);
    if (errors)      parts.push(`${errors} erreur${errors > 1 ? 's' : ''}`);
    setImportToast({ msg: parts.join(' · '), type: errors && !added && !updated && !caisseAdded ? 'error' : 'success' });
    setTimeout(() => setImportToast(null), 4000);
  };

  return (
    <div className="app-shell">
      {/* Hidden file input for JSON import */}
      <input
        ref={importRef}
        type="file"
        accept=".json"
        multiple
        hidden
        onChange={handleImportFiles}
      />

      {/* Header */}
      <header className="app-header tres-app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand compact">
            <div className="brand-mark"><img src={`${import.meta.env.BASE_URL}abidi-logo.png`} alt="Groupe ABIDI" /></div>
            <div><span>GROUPE ABIDI</span><strong>Trésorerie</strong></div>
          </div>
        </div>
        <div className="header-actions">
          {isAnalyst && (
            <button className="header-import tres-import-btn" onClick={() => importRef.current?.click()}>
              <Upload size={17} /><span>Importer JSON</span>
            </button>
          )}
          <button className="header-import tres-reset-btn" onClick={handleResetAll} title="Supprimer toutes les données">
            <Trash2 size={16} /><span>Réinitialiser</span>
          </button>
          <div className="user-chip">
            <div><strong>{session.full_name}</strong><small>{isAnalyst ? 'Analyste' : 'Manager'}</small></div>
            <span>{session.full_name?.charAt(0) || 'A'}</span>
          </div>
          <button className="icon-button" onClick={onLogout} aria-label="Déconnexion"><LogOut size={18} /></button>
          <button className="tres-back-btn" onClick={onBack}><ArrowLeft size={15} /> Portail</button>
        </div>
      </header>

      {/* Import toast */}
      {importToast && (
        <div className={`toast ${importToast.type}`} style={{ zIndex: 200 }}>
          <span>{importToast.msg}</span>
          <button onClick={() => setImportToast(null)}><X size={14} /></button>
        </div>
      )}

      <main className="app-main tres-main">
        {selectedEntity ? (
          /* ── Detail view ── */
          <EntityDetailView
            entity={selectedEntity}
            color={colorsMap[selectedEntity.key] || C.blue}
            trendData={trendsMap[selectedEntity.key] || []}
            onBack={() => setSelectedEntityKey(null)}
          />
        ) : (
          /* ── Main list view ── */
          <>
            {/* Hero — compact bar */}
            <section className="tres-hero">
              <div className="tres-hero-copy">
                <span className="eyebrow"><CalendarDays size={13} /> Rapport du {lastDate}</span>
                <h1>Trésorerie — synthèse journalière</h1>
                <p>Brouillard de caisse · {entities.length} société{entities.length > 1 ? 's' : ''} · Groupe ABIDI</p>
              </div>
              <div className="tres-hero-right">
                <div className="tres-hero-score">
                  <small>Solde total caisses</small>
                  <strong>{fshort(totalSolde)}</strong>
                  <span>DA — {entities.length} entité{entities.length > 1 ? 's' : ''}</span>
                </div>
                {allDates.length > 0 && (
                  <div className="tres-hero-date">
                    <label htmlFor="tres-date-select"><CalendarDays size={12} /> Date :</label>
                    <div className="tres-date-select-wrap">
                      <select
                        id="tres-date-select"
                        className="tres-date-select"
                        value={activeDate || ''}
                        onChange={e => setSelectedDate(e.target.value === latestDate ? null : e.target.value || null)}
                      >
                        {[...allDates].reverse().map(d => (
                          <option key={d} value={d}>
                            {d}{d === latestDate ? '  ✓ Dernier rapport' : ''}
                          </option>
                        ))}
                      </select>
                      <CalendarDays size={12} className="tres-date-select-icon" />
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Global KPIs */}
            <div className="tres-kpi-row">
              <KpiCard icon={Wallet} label="Solde total caisses" value={fshort(totalSolde) + ' DA'} sub={entities.length + ' sociétés'} tone="ink" />
              <KpiCard icon={TrendingUp} label="Total recettes du jour" value={fshort(totalRecettes) + ' DA'} tone="green" up={true} />
              <KpiCard icon={TrendingDown} label="Total dépenses du jour" value={fshort(totalDepenses) + ' DA'} tone="red" up={false} />
              <KpiCard icon={Scale} label="Flux net du jour" value={(netFlux >= 0 ? '+' : '') + fshort(netFlux) + ' DA'} tone={netFlux >= 0 ? 'green' : 'red'} />
            </div>

            {/* Caisse Manager section — masked by default */}
            {caissesReports.length > 0 && (
              <CaisseManagerSection reports={caissesReports} />
            )}

            {/* Section — Sociétés */}
            <div className="tres-section-label">
              <Building2 size={13} />
              <span>Sociétés — Brouillard de caisse</span>
              <span className="tres-section-count">{entities.length}</span>
            </div>

            {/* Entity grid — dynamic */}
            <div className="ent-sum-grid">
              {entities.map((e) => (
                <EntitySummaryCard
                  key={e.key}
                  entity={e}
                  color={colorsMap[e.key] || C.blue}
                  onClick={() => { if (activeDate === latestDate || !selectedDate) setSelectedEntityKey(e.key); }}
                />
              ))}
            </div>

            {/* Section — Analyse */}
            <div className="tres-section-label" style={{ marginTop: 28 }}>
              <TrendingUp size={13} />
              <span>Analyse décisionnelle — Trésorerie groupe</span>
              <span className="tres-section-count">{trendData.length}j</span>
            </div>

            {/* ── Analysis block ── */}
            {(() => {
              if (trendData.length === 0) return null;
              const first = trendData[0], last = trendData[trendData.length - 1];
              const variation7j = last.total - first.total;
              const netFluxData = trendData.map(d => ({ date: d.date, net: d.recettes - d.depenses, recettes: d.recettes, depenses: d.depenses }));
              const avgNet = netFluxData.reduce((s, d) => s + d.net, 0) / netFluxData.length;
              const peakDay = trendData.reduce((best, d) => d.total > best.total ? d : best, trendData[0]);
              const lowDay  = trendData.reduce((low,  d) => d.total < low.total  ? d : low,  trendData[0]);
              const bestFlux = netFluxData.reduce((b, d) => d.net > b.net ? d : b, netFluxData[0]);
              const worstFlux = netFluxData.reduce((w, d) => d.net < w.net ? d : w, netFluxData[0]);

              // Concentration: entity share of latest total
              const concentrationData = [...entities]
                .sort((a, b) => b.solde_final - a.solde_final)
                .map((e, i) => ({
                  name: e.name.length > 20 ? e.name.slice(0, 19) + '…' : e.name,
                  value: e.solde_final,
                  pct: totalSolde > 0 ? (e.solde_final / totalSolde) * 100 : 0,
                  fill: (colorsMap[e.key] || COLOR_POOL[i % COLOR_POOL.length]),
                }));

              // Entity performance: variation first→last day in trend
              const entityPerf = Object.entries(trendsMap)
                .map(([key, arr]) => {
                  if (arr.length < 2) return null;
                  const f = arr[0], l = arr[arr.length - 1];
                  const delta = l.total - f.total;
                  const name = (entitiesMap[key]?.name || key);
                  return { key, name: name.length > 18 ? name.slice(0, 17) + '…' : name, delta, pct: f.total > 0 ? (delta / f.total) * 100 : 0, fill: delta >= 0 ? C.green : C.red };
                })
                .filter(Boolean)
                .sort((a, b) => b.delta - a.delta);

              // ── Alertes automatiques ──────────────────────────────────
              const alertes = [];

              // Concentration risk
              const topEntity = concentrationData[0];
              if (topEntity && topEntity.pct > 60)
                alertes.push({ sev: 'warn', icon: 'conc', title: 'Risque de concentration', msg: `${topEntity.name} détient ${topEntity.pct.toFixed(0)}% du solde groupe. Une défaillance unique impacte toute la trésorerie.` });

              // Declining entities (3 consecutive days down)
              Object.entries(trendsMap).forEach(([key, arr]) => {
                if (arr.length < 3) return;
                const last3 = arr.slice(-3);
                if (last3[0].total > last3[1].total && last3[1].total > last3[2].total) {
                  const name = entitiesMap[key]?.name || key;
                  const delta = last3[2].total - last3[0].total;
                  alertes.push({ sev: 'warn', icon: 'trend', title: `${name}`, msg: `Solde en baisse 3 jours consécutifs : ${fshort(Math.abs(delta))} DA de perte sur ${last3.length} jours.` });
                }
              });

              // Cash burn — days remaining per entity
              const joursData = Object.entries(trendsMap).map(([key, arr]) => {
                const totalDep = arr.reduce((s, d) => s + d.depenses, 0);
                const avgDailyDep = arr.length > 0 ? totalDep / arr.length : 0;
                const entity = entitiesMap[key];
                const solde = entity?.solde_final ?? 0;
                const jours = avgDailyDep > 1000 ? Math.round(solde / avgDailyDep) : null;
                const name = (entity?.name || key);
                if (jours !== null && jours < 30)
                  alertes.push({ sev: jours < 7 ? 'crit' : 'warn', icon: 'clock', title: `${name}`, msg: `Seulement ${jours} jour${jours > 1 ? 's' : ''} de trésorerie au rythme actuel (${fshort(avgDailyDep)} DA/j de dépenses).` });
                return {
                  name: name.length > 20 ? name.slice(0, 19) + '…' : name,
                  fullName: name, jours, avgDailyDep, solde,
                  fill: jours === null ? '#b0a89e' : jours < 30 ? C.red : jours < 90 ? C.gold : C.green,
                  inactive: avgDailyDep < 1000,
                };
              }).sort((a, b) => {
                if (a.inactive && !b.inactive) return 1;
                if (!a.inactive && b.inactive) return -1;
                return (a.jours ?? 999) - (b.jours ?? 999);
              });

              // Dormant entities
              Object.entries(trendsMap).forEach(([key, arr]) => {
                const totalRec = arr.reduce((s, d) => s + d.recettes, 0);
                const totalDep = arr.reduce((s, d) => s + d.depenses, 0);
                if (totalRec === 0 && totalDep === 0 && arr.length >= 3) {
                  const name = entitiesMap[key]?.name || key;
                  alertes.push({ sev: 'info', icon: 'dormant', title: `${name}`, msg: `Aucune transaction sur ${arr.length} jours. Vérifier l'activité de cette entité.` });
                }
              });

              // Negative flux trend (last 3 days all negative net)
              if (trendData.length >= 3) {
                const last3 = trendData.slice(-3);
                const allNeg = last3.every(d => d.recettes - d.depenses < 0);
                if (allNeg) alertes.push({ sev: 'warn', icon: 'trend', title: 'Flux groupe négatif', msg: `Le groupe a des sorties nettes supérieures aux entrées sur les 3 derniers jours.` });
              }

              // ── Flux net cumulé ───────────────────────────────────────
              let cum = 0;
              const cumFlux = trendData.map(d => {
                cum += d.recettes - d.depenses;
                return { date: d.date, cumul: cum, net: d.recettes - d.depenses };
              });
              const cumFinal = cumFlux[cumFlux.length - 1]?.cumul ?? 0;

              // ── Activité scatter (recettes vs dépenses sur la période) ─
              const activityData = Object.entries(trendsMap).map(([key, arr]) => {
                const totalRec = arr.reduce((s, d) => s + d.recettes, 0);
                const totalDep = arr.reduce((s, d) => s + d.depenses, 0);
                const name = entitiesMap[key]?.name || key;
                return { name: name.length > 18 ? name.slice(0, 17) + '…' : name, fullName: name, recettes: totalRec, depenses: totalDep, fill: colorsMap[key] || '#888', net: totalRec - totalDep };
              });
              const maxActivity = Math.max(...activityData.map(d => Math.max(d.recettes, d.depenses)), 1);

              return (
                <>
                  {/* ── 1. ROW: Solde + Flux net cumulé ── */}
                  <div className="an-charts-row">
                    {/* Solde groupe — évolution */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div><span>Évolution</span><h2>Solde total groupe</h2></div>
                        <small>{entities.length} entités · {trendData.length}j</small>
                      </header>
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height={230}>
                          <AreaChart data={trendData} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                            <defs>
                              <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={C.red} stopOpacity={0.18}/>
                                <stop offset="95%" stopColor={C.red} stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4"/>
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }}/>
                            <YAxis axisLine={false} tickLine={false} tickFormatter={fshort} tick={{ fontSize: 9 }}/>
                            <Tooltip content={<ChartTooltip money />}/>
                            <ReferenceLine y={first.total} stroke="#c8bfb5" strokeDasharray="5 3" strokeWidth={1}
                              label={{ value: 'Début', position: 'insideTopLeft', fontSize: 8, fill: '#b0a090' }}/>
                            {activeDate && <ReferenceLine x={activeDate} stroke={C.gold} strokeWidth={2} strokeDasharray="4 3"/>}
                            <Area type="monotone" dataKey="total" name="Solde total" stroke={C.red} strokeWidth={2.5}
                              fill="url(#gTotal)" dot={{ r: 3, fill: C.red, strokeWidth: 0 }} activeDot={{ r: 5 }}/>
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </article>

                    {/* Flux net cumulé — the most decisive cash flow signal */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Flux cumulé</span>
                          <h2>Accumulation nette sur la période</h2>
                        </div>
                        <span className={`an-cum-badge ${cumFinal >= 0 ? 'pos' : 'neg'}`}>
                          {cumFinal >= 0 ? '+' : ''}{fshort(cumFinal)} DA
                        </span>
                      </header>
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height={230}>
                          <AreaChart data={cumFlux} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
                            <defs>
                              <linearGradient id="gCum" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={cumFinal >= 0 ? C.green : C.red} stopOpacity={0.2}/>
                                <stop offset="95%" stopColor={cumFinal >= 0 ? C.green : C.red} stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} stroke="#eee7df" strokeDasharray="4 4"/>
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10 }}/>
                            <YAxis axisLine={false} tickLine={false} tickFormatter={v => (v >= 0 ? '+' : '') + fshort(v)} tick={{ fontSize: 9 }}/>
                            <Tooltip formatter={(v) => [(v >= 0 ? '+' : '') + fmoney(v) + ' DA', 'Flux cumulé']} labelFormatter={l => `Au ${l}`}/>
                            <ReferenceLine y={0} stroke="#c8bfb5" strokeWidth={1.5} label={{ value: 'Équilibre', position: 'insideTopLeft', fontSize: 8, fill: '#b0a090' }}/>
                            <Area type="monotone" dataKey="cumul" name="Flux cumulé"
                              stroke={cumFinal >= 0 ? C.green : C.red} strokeWidth={2.5}
                              fill="url(#gCum)" dot={{ r: 3, fill: cumFinal >= 0 ? C.green : C.red, strokeWidth: 0 }} activeDot={{ r: 5 }}/>
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="an-cum-note">
                        {cumFinal >= 0
                          ? `✓ Le groupe a généré un excédent net de ${fshort(cumFinal)} DA sur la période.`
                          : `⚠ Le groupe a consommé ${fshort(Math.abs(cumFinal))} DA de trésorerie nette sur la période.`}
                      </div>
                    </article>
                  </div>

                  {/* ── 2. ROW: Jours de trésorerie + Matrice d'activité ── */}
                  <div className="an-charts-row">
                    {/* Jours de trésorerie par entité — THE decision chart */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Autonomie financière</span>
                          <h2>Jours de trésorerie par entité</h2>
                        </div>
                        <small>au rythme actuel de dépenses</small>
                      </header>
                      <div className="chart-wrap">
                        <div className="an-jours-wrap">
                          {joursData.map((e, i) => (
                            <div key={i} className="an-jours-row">
                              <span className="an-jours-name">{e.name}</span>
                              <div className="an-jours-track">
                                {e.inactive ? (
                                  <div className="an-jours-inactive">Aucune dépense enregistrée</div>
                                ) : (
                                  <>
                                    <div className="an-jours-bar" style={{
                                      width: `${Math.min((e.jours / 180) * 100, 100)}%`,
                                      background: e.fill,
                                    }} />
                                    <span className="an-jours-val" style={{ color: e.fill }}>
                                      {e.jours > 180 ? '>180j' : `${e.jours}j`}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                          <div className="an-jours-legend">
                            <span style={{ color: C.green }}>■ &gt;90j — Sûr</span>
                            <span style={{ color: C.gold }}>■ 30–90j — Surveiller</span>
                            <span style={{ color: C.red }}>■ &lt;30j — Critique</span>
                          </div>
                        </div>
                      </div>
                    </article>

                    {/* Matrice d'activité — scatter recettes vs dépenses */}
                    <article className="panel chart-panel">
                      <header className="panel-header">
                        <div>
                          <span>Matrice d'activité</span>
                          <h2>Recettes vs Dépenses — {trendData.length} jours</h2>
                        </div>
                        <small>par entité · DA cumulé</small>
                      </header>
                      <div className="chart-wrap" style={{ position: 'relative' }}>
                        <div className="an-scatter-labels">
                          <span className="an-quad-tl">Encaissement élevé / Dépenses faibles<br/><small>→ Excédentaire</small></span>
                          <span className="an-quad-tr">Forte activité bilatérale<br/><small>→ À surveiller</small></span>
                          <span className="an-quad-bl">Peu actif<br/><small>→ Dormant</small></span>
                          <span className="an-quad-br">Dépenses élevées / Peu de recettes<br/><small>→ Déficitaire</small></span>
                        </div>
                        <ResponsiveContainer width="100%" height={260}>
                          <ScatterChart margin={{ top: 20, right: 20, left: -10, bottom: 10 }}>
                            <CartesianGrid stroke="#eee7df" strokeDasharray="4 4"/>
                            <XAxis type="number" dataKey="recettes" name="Recettes" axisLine={false} tickLine={false}
                              tickFormatter={fshort} tick={{ fontSize: 9, fill: '#8f847c' }} label={{ value: 'Recettes →', position: 'insideBottomRight', fontSize: 9, fill: '#8f847c', offset: -4 }}/>
                            <YAxis type="number" dataKey="depenses" name="Dépenses" axisLine={false} tickLine={false}
                              tickFormatter={fshort} tick={{ fontSize: 9, fill: '#8f847c' }} label={{ value: '↑ Dépenses', angle: -90, position: 'insideTopLeft', fontSize: 9, fill: '#8f847c', offset: 10 }}/>
                            <ZAxis range={[80, 80]}/>
                            <Tooltip cursor={{ strokeDasharray: '3 3' }}
                              content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const d = payload[0].payload;
                                return (
                                  <div className="cm-tooltip">
                                    <div className="cm-tooltip-title">{d.fullName}</div>
                                    <div className="cm-tooltip-row"><span style={{color: C.green}}>Recettes</span><span>{fmoney(d.recettes)} DA</span></div>
                                    <div className="cm-tooltip-row"><span style={{color: C.red}}>Dépenses</span><span>{fmoney(d.depenses)} DA</span></div>
                                    <div className="cm-tooltip-row"><span>Net</span><span style={{color: d.net >= 0 ? C.green : C.red}}>{d.net >= 0 ? '+' : ''}{fmoney(d.net)} DA</span></div>
                                  </div>
                                );
                              }}/>
                            <ReferenceLine x={maxActivity / 2} stroke="#ddd" strokeDasharray="6 3" strokeWidth={1}/>
                            <ReferenceLine y={maxActivity / 2} stroke="#ddd" strokeDasharray="6 3" strokeWidth={1}/>
                            <Scatter data={activityData} shape={(props) => {
                              const { cx, cy, payload } = props;
                              return (
                                <g>
                                  <circle cx={cx} cy={cy} r={10} fill={payload.fill} fillOpacity={0.8} stroke={payload.fill} strokeWidth={1.5}/>
                                  <text x={cx} y={cy - 15} textAnchor="middle" fontSize={8} fill="#5a4f47" fontWeight={700}>{payload.name.split(' ')[0]}</text>
                                </g>
                              );
                            }}/>
                          </ScatterChart>
                        </ResponsiveContainer>
                      </div>
                    </article>
                  </div>
                </>
              );
            })()}
          </>
        )}
      </main>
    </div>
  );
}

// ── Root ─────────────────────────────────────────────────────────────────────

export default function TresorerieApp({ onBack }) {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);

  const login = async (account) => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 300));
    setSession(account);
    setBusy(false);
  };

  if (!session) return <TresLogin busy={busy} onLogin={login} onBack={onBack} />;
  return <TresDashboard session={session} onLogout={() => setSession(null)} onBack={onBack} />;
}

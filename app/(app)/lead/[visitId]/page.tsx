"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ContractModal } from "@/components/quote/ContractModal";
import { ChatInterface } from "@/components/chat/ChatInterface";
import { SlotPicker } from "@/components/calendar/SlotPicker";
import { NotesPanel } from "@/components/lead/NotesPanel";
import { formatPhoneNumber } from "@/lib/utils";
import { useLocale } from "@/lib/locale-context";
import {
  ArrowLeft,
  Loader2,
  MapPin,
  User,
  FileText,
  MessageSquare,
  Clock,
  Package,
  Pencil,
  Save,
  Upload,
  X,
  Eye,
  BadgeCheck,
  ShieldAlert,
  RotateCcw,
  Trash2,
  CheckCircle,
  Calendar,
  Play,
  Tag,
  ChevronDown,
  Undo2,
  Home,
} from "lucide-react";

const FIELD_LABEL_MAP: Record<string, string> = {
  clientName: "Nombre del Cliente",
  clientEmail: "Email del Cliente",
  address: "Dirección",
  closingDate: "Fecha de Cierre",
  paymentMethod: "Método de Pago",
  primaryRep: "Representante Principal",
  primaryRepCommPct: "% Comisión Principal",
  secondaryRep: "Representante Secundario",
  secondaryRepCommPct: "% Comisión Secundario",
  tertiaryRep: "Representante Terciario",
  tertiaryRepCommPct: "% Comisión Terciario",
  solarFinancier: "Financiadora Solar",
  systemSize: "Tamaño del Sistema",
  hoaInfo: "Información HOA",
  ppwSold: "PPW Vendido",
  umbrella: "Umbrella",
  clientIncentive: "Incentivo al Cliente",
  mpuPanels: "Paneles MPU",
  siteSurveyDate: "Fecha Site Survey",
  panelsUpCount: "Paneles a Subir",
  panelsDownCount: "Paneles a Bajar",
  panelsPhotoUrl: "Fotos de Paneles",
  solarCostPrice: "Precio Costo Solar",
  solarSalePrice: "Precio Venta Solar",
  solarCommission: "Comisión Solar",
  electricBillUrl: "Recibo de Luz",
  closingFormUrl: "Formulario de Cierre",
  homeInsuranceUrl: "Seguro de Hogar",
  homeTitleUrl: "Título de Propiedad",
  idDocumentUrl: "ID del Cliente",
  roofType: "Tipo de Techo",
  roofCostPrice: "Precio Costo Techo",
  roofSalePrice: "Precio Venta Techo",
  roofCommission: "Comisión Techo",
  nocUrl: "NOC",
  materialsOrderUrl: "Orden de Materiales",
  roofReportUrl: "Reporte de Techo",
  exteriorScopeUrl: "Exterior Scope",
  propertyPhotosJson: "Fotos de Propiedad",
  waterSystemType: "Tipo de Tratamiento",
  waterCostPrice: "Costo",
  waterSalePrice: "Precio de Venta",
  waterCommission: "Comisión",
  otherCostPrice: "Costo",
  otherSalePrice: "Precio de Venta",
  otherCommission: "Comisión",
  fenceCostPrice: "Precio Costo Fence",
  fenceSalePrice: "Precio Venta Fence",
  fenceCommission: "Comisión Fence",
  gutterCostPrice: "Precio Costo Gutters",
  gutterSalePrice: "Precio Venta Gutters",
  gutterCommission: "Comisión Gutters",
  remodelacionCostPrice: "Precio Costo Remodelación",
  remodelacionSalePrice: "Precio Venta Remodelación",
  remodelacionCommission: "Comisión Remodelación",
  generalCostPrice: "Costo",
  generalSalePrice: "Precio Total",
};

const STAGE_LABELS: Record<string, string> = {
  IN_PROGRESS: "Lead",
  PROPOSAL_ACCEPTED: "Leads Potenciales",
  PROJECT: "En Proyecto",
  CLOSED: "Proyecto Cerrado",
  CANCELLED: "Cancelado",
};

const STAGE_COLORS: Record<string, string> = {
  IN_PROGRESS: "bg-blue-100 text-blue-700 border-blue-300",
  PROPOSAL_ACCEPTED: "bg-emerald-100 text-emerald-700 border-emerald-300",
  PROJECT: "bg-amber-100 text-amber-700 border-amber-300",
  CLOSED: "bg-violet-100 text-violet-700 border-violet-300",
  CANCELLED: "bg-red-100 text-red-700 border-red-300",
};

import {
  COMMON_FIELDS,
  OPTIONAL_FIELDS,
  FILE_FIELD_KEYS,
} from "@/lib/project-constants";
import {
  computeVisitFinancials,
  getProjectTypeFinanceMapping,
  toFiniteNumber,
} from "@/lib/project-finance";

const FIELD_TYPES: Record<string, string> = {
  closingDate: "date",
  primaryRepCommPct: "number",
  secondaryRepCommPct: "number",
  tertiaryRepCommPct: "number",
  umbrella: "select",
  solarCommission: "number",
  roofCommission: "number",
  waterCommission: "number",
  fenceCommission: "number",
  gutterCommission: "number",
  remodelacionCommission: "number",
  otherCommission: "number",
  panelsUpCount: "number",
  panelsDownCount: "number",
  solarCostPrice: "number",
  solarSalePrice: "number",
  roofCostPrice: "number",
  roofSalePrice: "number",
  waterCostPrice: "number",
  waterSalePrice: "number",
  fenceCostPrice: "number",
  fenceSalePrice: "number",
  gutterCostPrice: "number",
  gutterSalePrice: "number",
  remodelacionCostPrice: "number",
  remodelacionSalePrice: "number",
  otherCostPrice: "number",
  otherSalePrice: "number",
  siteSurveyDate: "date",
  waterSystemType: "select",
  hoaInfo: "text",
};

const FIELD_GROUPS: Record<string, { label: string; prefix: string }> = {
  solar: { label: "Panel Solar", prefix: "solar" },
  roof: { label: "Techo", prefix: "roof" },
  water: { label: "Purificador de Agua", prefix: "water" },
  panels: { label: "Paneles", prefix: "panels" },
  electric: { label: "Documentos", prefix: "electric" },
  id: { label: "Documentos", prefix: "id" },
  home: { label: "Documentos", prefix: "home" },
  noc: { label: "Documentos", prefix: "noc" },
  exterior: { label: "Documentos", prefix: "exterior" },
  property: { label: "Documentos", prefix: "property" },
  materials: { label: "Documentos", prefix: "materials" },
  closing: { label: "Documentos", prefix: "closing" },
};

const POST_CLOSURE_TAGS = [
  "En permisos",
  "Permisos aprobados",
  "Instalado",
  "PTO",
  "Finalizado",
];

function groupFieldsByType(
  fields: { fieldName: string; fieldLabel?: string; fieldType?: string }[],
) {
  const groups: Record<
    string,
    { fieldName: string; fieldLabel?: string; fieldType?: string }[]
  > = {};
  const other: typeof fields = [];
  for (const f of fields) {
    let grouped = false;
    for (const [key, g] of Object.entries(FIELD_GROUPS)) {
      if (f.fieldName.startsWith(g.prefix)) {
        if (!groups[key]) groups[key] = [];
        groups[key].push(f);
        grouped = true;
        break;
      }
    }
    if (!grouped) other.push(f);
  }
  return { groups, other };
}

function fieldLabel(key: string, i18nLabels?: Record<string, string>): string {
  return (
    i18nLabels?.[key] ||
    FIELD_LABEL_MAP[key] ||
    key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())
  );
}

function isFileFieldKey(key: string): boolean {
  return FILE_FIELD_KEYS.has(key);
}

function getTimelineColor(action: string): string {
  if (action === "Lead creado") return "#3b82f6";
  if (action === "Propuesta aceptada") return "#22c55e";
  if (action === "Proyecto iniciado") return "#eab308";
  if (action === "Cerrado") return "#8b5cf6";
  if (action === "Cancelado") return "#ef4444";
  if (action === "Objeción") return "#fb7800";
  if (action === "No disponible") return "#6b7280";
  return "#6b7280";
}

function isFieldHiddenForPartner(
  fieldName: string,
  fieldLabelStr?: string,
): boolean {
  const name = fieldName.toLowerCase();
  const label = (fieldLabelStr || "").toLowerCase();

  const sensitiveKeywords = [
    "comm",
    "comision",
    "comisión",
    "cost",
    "costo",
    "price",
    "precio",
    "incentive",
    "incentivo",
    "sale",
    "venta",
  ];

  for (const kw of sensitiveKeywords) {
    if (name.includes(kw) || label.includes(kw)) {
      return true;
    }
  }

  if (name.includes("repcomm") || name.includes("commpct")) return true;

  if (
    name === "primaryrep" ||
    name === "secondaryrep" ||
    name === "tertiaryrep"
  )
    return true;

  return false;
}

// Campos obligatorios para llegar al 100%
const REQUIRED_COMMON_FIELDS = new Set([
  "closingDate",
  "primaryRep",
  "primaryRepCommPct",
]);
// Campos secundarios opcionales de COMMON_FIELDS
// (secondaryRep, tertiaryRep, generalCostPrice, generalSalePrice son opcionales)

function calculateProjectCompletion(
  projectDetails: Record<string, unknown> | null | undefined,
  fieldMetas: FieldMeta[],
  stage?: string,
  hasPanelSolar: boolean = false,
): number {
  if (!projectDetails) return 0;

  const isValid = (val: unknown) => {
    if (val === undefined || val === null) return false;
    if (typeof val === "string" && val.trim() === "") return false;
    if (typeof val === "string" && val.trim() === "[]") return false;
    return true;
  };

  const requiredCommonFields = COMMON_FIELDS.filter(
    (f) => !OPTIONAL_FIELDS.includes(f),
  );
  let totalFields = requiredCommonFields.length;
  let completedFields = requiredCommonFields.filter((f) =>
    isValid(projectDetails[f]),
  ).length;

  const billFields = ["_billClientName", "_billClientEmail", "_billPhone"];
  for (const field of billFields) {
    totalFields++;
    if (isValid(projectDetails[field])) {
      completedFields++;
    }
  }

  for (const meta of fieldMetas) {
    if (
      COMMON_FIELDS.includes(meta.fieldName) ||
      FILE_FIELD_KEYS.has(meta.fieldName) ||
      meta.fieldName.startsWith("hoa")
    )
      continue;

    if (meta.isRequired !== false) {
      totalFields++;
      if (isValid(projectDetails[meta.fieldName])) completedFields++;
    }
  }

  if (stage === "PROJECT" || stage === "CLOSED") {
    totalFields += 1;
    // ID del Cliente: a single uploaded file (front or back of the ID)
    // is enough to mark the field complete. The bill syncs its
    // additionalFileUrl into projectDetails.idDocumentUrl on save
    // (see saveProjectDetailsAction), so checking that mirror is
    // sufficient. A second file is optional.
    if (isValid(projectDetails["idDocumentUrl"])) completedFields++;

    if (hasPanelSolar) {
      totalFields += 1;
      if (isValid(projectDetails["electricBillUrl"])) completedFields++;
    }
  }

  return totalFields > 0
    ? Math.round((completedFields / totalFields) * 100)
    : 0;
}

interface VisitDetails {
  id: number;
  stage: string;
  outcome: string | null;
  legacyNotes: string | null;
  scheduledAt?: string | null;
  createdAt: string;
  completedAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  contractSignatures?: string | null;
  contractFields?: string | null;
  parcel: {
    id: string;
    address: string;
    ownerName: string | null;
    partnerId?: number | null;
    metadata: string | null;
    visitHistory?: {
      id: number;
      visitedAt: string;
      status: string;
      notes: string | null;
      setter: { id: number; name: string };
    }[];
  };
  setter: { id: number; name: string; email: string; role?: string };
  closer?: { id: number; name: string; email: string } | null;
  bill?: {
    id: number;
    imageUrl: string | null;
    phone: string;
    clientName: string | null;
    clientEmail: string | null;
    notes: string | null;
    additionalFileUrl?: string | null;
    additionalFileName?: string | null;
    additionalFile2Url?: string | null;
    additionalFile2Name?: string | null;
  } | null;
  projectDetails?: Record<string, unknown> & { createdAt?: string };
  projects: {
    projectType: { id: number; name: string };
    partnerId?: number | null;
    partner?: { id: number; name: string } | null;
  }[];
  objections: {
    objection: { id: number; name: string; color: string };
    notes: string | null;
  }[];
  closerObjections: {
    closerObjection: { id: number; name: string; color: string };
    notes: string | null;
  }[];
  commissions?: {
    id: number;
    percentage: number;
    role: string;
    user: { id: number; name: string };
  }[];
  chatRoom?: { id: number } | null;
}

interface FieldMeta {
  fieldName: string;
  fieldLabel: string;
  fieldType: string;
  options?: string;
  isRequired?: boolean;
}

interface HistoryEntry {
  date: string;
  action: string;
  userName: string;
  userId?: number;
  details: string;
}

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = useLocale();
  const visitId = Number(params.visitId);
  if (isNaN(visitId)) {
    return (
      <div className="text-center py-12">
        <p className="text-on-surface-variant">{t.pipeline?.leadDetails?.labels?.invalidProjectId || "ID de proyecto inválido"}</p>
      </div>
    );
  }
  const role = session?.user?.role ?? "";

  const [visit, setVisit] = useState<VisitDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [startingProject, setStartingProject] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);
  const creatingChatRef = useRef(false);
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "datos",
  );

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams, activeTab]);

  const [editFields, setEditFields] = useState<Record<string, string>>({});
  const hasChangesRef = useRef(false);
  const editFieldsRef = useRef<Record<string, string>>({});

  const [pendingBillFile, setPendingBillFile] = useState<File | null>(null);
  const [pendingIdFile, setPendingIdFile] = useState<File | null>(null);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  const handleFieldChange = (key: string, value: string) => {
    hasChangesRef.current = true;
    editFieldsRef.current = { ...editFieldsRef.current, [key]: value };
    setEditFields((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasChangesRef.current) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const [fieldMetas, setFieldMetas] = useState<FieldMeta[]>([]);
  const [fieldMetasByProject, setFieldMetasByProject] = useState<
    { projectTypeName: string; projectTypeId: number; fields: FieldMeta[] }[]
  >([]);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [postCloseTags, setPostCloseTags] = useState("");
  const [tagSaving, setTagSaving] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [leadTags, setLeadTags] = useState<{ name: string; color: string }[]>(
    [],
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [notAvailTags, setNotAvailTags] = useState<any[]>([]);
  const [repUsers, setRepUsers] = useState<{ id: number; name: string; role: string }[]>([]);
  const hasInitializedEditFields = useRef(false);

  useEffect(() => {
    hasInitializedEditFields.current = false;
  }, [visitId]);

  useEffect(() => {
    fetch("/api/users/reps")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setRepUsers(data);
      })
      .catch(() => {});
  }, []);

  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [scheduleCloserId, setScheduleCloserId] = useState("");
  const [scheduleSlotId, setScheduleSlotId] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [scheduleClosers, setScheduleClosers] = useState<any[]>([]);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  // Track the last fetched visit's `updatedAt` so we can detect when
  // another user (closer/admin) saves while this tab is open. Without
  // this, two users looking at the same lead can clobber each other's
  // changes — the polling refresh would land between the user's PATCH
  // and their POST and silently drop the new values.
  const lastFetchedUpdatedAtRef = useRef<string | null>(null);
  const fetchVisitDetails = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/visits/${visitId}/details`);
      if (res.status === 403) {
        toast.error(t.pipeline?.leadDetails?.toasts?.noPermission || "No tienes permiso para ver este proyecto");
        router.push("/dashboard");
        return;
      }
      if (!res.ok) throw new Error("Error fetching visit");
      const data = await res.json();

      // Detect that the server's view of this visit moved forward while
      // we were idle. If so, surface a non-blocking toast so the user
      // knows their cached state is stale.
      const serverUpdatedAt = data?.updatedAt || null;
      if (
        silent &&
        lastFetchedUpdatedAtRef.current &&
        serverUpdatedAt &&
        serverUpdatedAt !== lastFetchedUpdatedAtRef.current
      ) {
        toast.info(t.pipeline?.leadDetails?.toasts?.updatedByOther || "Otro usuario actualizó este proyecto", {
          description:
            t.pipeline?.leadDetails?.toasts?.updatedByOtherDesc || "Los datos visibles se han refrescado desde el servidor.",
        });
      }
      lastFetchedUpdatedAtRef.current = serverUpdatedAt;

      setVisit(data);
    } catch {
      if (!silent) toast.error(t.pipeline?.leadDetails?.toasts?.loadError || "Error al cargar los detalles del proyecto");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const initEditFields = useCallback(() => {
    if (!visit || hasInitializedEditFields.current) return;
    const fields: Record<string, string> = {};
    const pd = visit.projectDetails || {};
    for (const key of COMMON_FIELDS) {
      const val = pd[key];
      if (val !== undefined && val !== null) {
        if (key === "closingDate" && typeof val === "string") {
          fields[key] = val.split("T")[0];
        } else {
          fields[key] = String(val);
        }
      } else {
        fields[key] = "";
      }
    }
    if (visit.bill) {
      if (visit.bill.clientName) fields._billClientName = visit.bill.clientName;
      else if (pd.clientName) fields._billClientName = String(pd.clientName);
      if (visit.bill.clientEmail)
        fields._billClientEmail = visit.bill.clientEmail;
      else if (pd.clientEmail) fields._billClientEmail = String(pd.clientEmail);
      if (visit.bill.phone) fields._billPhone = visit.bill.phone;
      if (visit.bill.notes) fields._billNotes = visit.bill.notes;
    } else {
      if (pd.clientName) fields._billClientName = String(pd.clientName);
      if (pd.clientEmail) fields._billClientEmail = String(pd.clientEmail);
    }
    setEditFields(fields);
    editFieldsRef.current = fields;
    hasInitializedEditFields.current = true;
  }, [visit]);

  const projectTypeKey =
    visit?.projects
      ?.map((p) => p.projectType.id)
      .sort()
      .join(",") ?? "";

  const fetchFieldMetas = useCallback(async () => {
    if (!visit?.projects?.length) return;
    const allMetas: FieldMeta[] = [];
    const byProject: {
      projectTypeName: string;
      projectTypeId: number;
      fields: FieldMeta[];
    }[] = [];
    const seen = new Set<number>();
    for (const project of visit.projects) {
      const ptId = project.projectType.id;
      if (seen.has(ptId)) continue;
      seen.add(ptId);
      try {
        const res = await fetch(
          `/api/admin/project-type-fields?projectTypeId=${ptId}`,
        );
        const fields = await res.json();
        if (Array.isArray(fields)) {
          allMetas.push(...fields);
          byProject.push({
            projectTypeName: project.projectType.name,
            projectTypeId: ptId,
            fields,
          });
        }
      } catch {
        /* skip */
      }
    }

    try {
      const typesRes = await fetch("/api/project-types");
      const types = await typesRes.json();
      const commons = Array.isArray(types)
        ? types.find(
            (t: { id: number; name: string }) => t.name === "Campos Comunes",
          )
        : null;
      if (commons) {
        const res = await fetch(
          `/api/admin/project-type-fields?projectTypeId=${commons.id}`,
        );
        const fields = await res.json();
        if (Array.isArray(fields)) {
          for (const f of fields) {
            if (!allMetas.some((m) => m.fieldName === f.fieldName)) {
              allMetas.push(f);
            }
          }
        }
      }
    } catch {
      /* skip */
    }

    setFieldMetas(allMetas);
    setFieldMetasByProject(byProject);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectTypeKey]);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/visits/${visitId}/history`);
      if (res.ok) {
        const data = await res.json();
        if (data.history) {
          setHistory(
            data.history.map(
              (h: {
                date: string;
                action: string;
                userName: string;
                details: string;
              }) => ({
                ...h,
                date: new Date(h.date).toLocaleString(),
              }),
            ),
          );
        }
      }
    } catch {
      /* skip */
    } finally {
      setHistoryLoading(false);
    }
  };

  const parsePostClosureTags = useCallback(() => {
    if (!visit) return;
    try {
      if (visit.contractFields) {
        const parsed = JSON.parse(visit.contractFields);
        if (parsed.postCloseTags) {
          setPostCloseTags(
            typeof parsed.postCloseTags === "string"
              ? parsed.postCloseTags
              : "",
          );
        } else {
          setPostCloseTags("");
        }
        if (parsed.draftSchedule && !visit.scheduledAt) {
          if (parsed.draftSchedule.date)
            setScheduleDate(parsed.draftSchedule.date);
          if (parsed.draftSchedule.time)
            setScheduleTime(parsed.draftSchedule.time);
          if (parsed.draftSchedule.closerId)
            setScheduleCloserId(parsed.draftSchedule.closerId);
        }
        return;
      }
    } catch {
      /* */
    }
    setPostCloseTags("");
  }, [visit]);

  useEffect(() => {
    fetchVisitDetails();
  }, [visitId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!visitId) return;
    const POLL_MS = 15_000;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    // Always refresh from the server on each poll. Skipping the poll
    // when the local user has unsaved edits was the original cause of
    // the "another user saved and I never saw it" bug — the local edits
    // would mask a remote save that happened in between.
    const refresh = () => {
      fetchVisitDetails(true);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
        if (!intervalId) {
          intervalId = setInterval(() => {
            if (document.visibilityState === "visible") {
              refresh();
            }
          }, POLL_MS);
        }
      } else {
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    if (document.visibilityState === "visible") {
      intervalId = setInterval(() => {
        if (document.visibilityState === "visible") {
          refresh();
        }
      }, POLL_MS);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (intervalId) clearInterval(intervalId);
    };
  }, [visitId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (visit) {
      initEditFields();
      parsePostClosureTags();
    }
  }, [visit, initEditFields, parsePostClosureTags]);

  useEffect(() => {
    if (visit) fetchFieldMetas();
  }, [fetchFieldMetas]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (visit && activeTab === "historial") fetchHistory();
  }, [activeTab, visitId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (
      activeTab === "chat" &&
      visit &&
      !visit.chatRoom?.id &&
      role !== "PARTNER"
    ) {
      createChatIfNeeded();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, visit?.id, visit?.chatRoom?.id, role]);

  useEffect(() => {
    if (visit?.parcel?.id) {
      fetch(`/api/parcels/${visit.parcel.id}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.parcelTags) setLeadTags(JSON.parse(data.parcelTags));
        })
        .catch(() => {});
    }
  }, [visit?.parcel?.id]);

  useEffect(() => {
    fetch("/api/admin/not-available-tags")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setNotAvailTags(d);
      })
      .catch(() => {});
  }, []);

  const fetchScheduleClosers = async () => {
    try {
      const res = await fetch("/api/closers");
      const data = await res.json();
      setScheduleClosers(data || []);
      if (data?.length === 1) {
        setScheduleCloserId(String(data[0].id));
      }
    } catch {
      /* */
    }
  };

  const hasPanelSolarForSchedule =
    visit?.projects?.some((p) =>
      p.projectType.name.toLowerCase().includes("panel solar"),
    ) ?? false;
  const showScheduleCloserDropdown =
    role === "SETTER_JR" || (role === "SETTER" && hasPanelSolarForSchedule);
  const scheduleIsSelfAssigned =
    role === "CLOSER" || (role === "SETTER" && !hasPanelSolarForSchedule);
  const scheduleCloser =
    scheduleClosers.find((c: any) => c.id === Number(scheduleCloserId)) ?? null;

  const handleScheduleVisit = async () => {
    if (!visit || !scheduleDate || !scheduleTime) {
      toast.error(t.pipeline?.leadDetails?.toasts?.selectDateTime || "Selecciona fecha y hora");
      return;
    }
    if (showScheduleCloserDropdown && !scheduleCloserId) {
      toast.error(t.pipeline?.leadDetails?.toasts?.selectCloser || "Selecciona un Closer");
      return;
    }
    if (!visit.projects || visit.projects.length === 0) {
      toast.error(t.pipeline?.leadDetails?.toasts?.selectProjectType || "Debes seleccionar al menos un tipo de proyecto");
      return;
    }
    setScheduleSaving(true);
    try {
      const scheduledAt = new Date(
        `${scheduleDate}T${scheduleTime}:00`,
      ).toISOString();
      const patchRes = await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: "PROPOSAL_ACCEPTED",
          scheduledAt,
          ...(scheduleIsSelfAssigned
            ? { closerId: Number(session?.user?.id) }
            : { closerId: Number(scheduleCloserId) }),
        }),
      });

      if (!patchRes.ok) {
        const errorData = await patchRes.json().catch(() => ({}));
        throw new Error(errorData.error || "Error al agendar cita");
      }

      toast.success(t.pipeline?.leadDetails?.toasts?.potentialLeadCreated || "Lead Potencial creado");
      router.push(`/dashboard?highlight=${visit.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al agendar");
    } finally {
      setScheduleSaving(false);
    }
  };

  useEffect(() => {
    if (visit && visit.stage === "IN_PROGRESS" && !visit.scheduledAt) {
      fetchScheduleClosers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit?.stage, visit?.scheduledAt]);

  const saveProjectDetailsAction = async (silent = false) => {
    if (!visit || !visitId) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      if (visit?.bill?.imageUrl) payload.electricBillUrl = visit.bill.imageUrl;
      if (visit?.bill?.additionalFileUrl || visit?.bill?.additionalFile2Url) {
        const arr = [];
        if (visit.bill?.additionalFileUrl)
          arr.push(visit.bill.additionalFileUrl);
        if (visit.bill?.additionalFile2Url)
          arr.push(visit.bill.additionalFile2Url);
        payload.idDocumentUrl = JSON.stringify(arr);
      }
      if (visit?.bill?.clientName) payload.clientName = visit.bill.clientName;
      if (visit?.bill?.clientEmail)
        payload.clientEmail = visit.bill.clientEmail;
      if (visit?.parcel?.address) payload.address = visit.parcel.address;
      for (const [key, value] of Object.entries(editFieldsRef.current)) {
        if (key.startsWith("_bill")) continue;
        if (value !== undefined) {
          const trimmed = typeof value === "string" ? value.trim() : value;
          if (
            (key === "electricBillUrl" || key === "idDocumentUrl") &&
            trimmed === "" &&
            payload[key]
          )
            continue;
          payload[key] = trimmed === "" ? null : trimmed;
        }
      }
      if (payload.closingDate && typeof payload.closingDate === "string") {
        payload.closingDate = new Date(payload.closingDate).toISOString();
      }
      if (
        payload.siteSurveyDate &&
        typeof payload.siteSurveyDate === "string"
      ) {
        payload.siteSurveyDate = new Date(payload.siteSurveyDate).toISOString();
      }
      if (
        Object.keys(payload).length === 0 &&
        !Object.keys(editFieldsRef.current).some((k) => k.startsWith("_bill"))
      ) {
        setSaving(false);
        return;
      }

      // Save Bill data
      const effectiveClientName =
        (typeof payload.clientName === "string" && payload.clientName.trim()) ||
        editFieldsRef.current._billClientName?.trim() ||
        visit.bill?.clientName ||
        null;

      if (effectiveClientName) {
        payload.clientName = effectiveClientName;
      }

      const billData: Record<string, string | null> = {
        phone:
          editFieldsRef.current._billPhone?.trim() || visit.bill?.phone || "",
        clientName: effectiveClientName,
        clientEmail:
          (typeof payload.clientEmail === "string" && payload.clientEmail.trim()) ||
          editFieldsRef.current._billClientEmail?.trim() ||
          visit.bill?.clientEmail ||
          null,
        notes:
          editFieldsRef.current._billNotes?.trim() || visit.bill?.notes || null,
        imageUrl: visit.bill?.imageUrl || null,
        additionalFileUrl: visit.bill?.additionalFileUrl || null,
        additionalFileName: visit.bill?.additionalFileName || null,
      };

      // Save Bill data — was previously swallowed on error which left
      // the bill out of sync when the user reloaded. Now we validate
      // the response and surface a specific error if it fails.
      const billRes = await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bill: { upsert: { create: billData, update: billData } },
        }),
      });
      if (!billRes.ok) {
        const errBody = await billRes.json().catch(() => ({}));
        const message =
          (errBody as { error?: string }).error || "Error al guardar recibo";
        if (!silent) toast.error(`Recibo: ${message}`);
        return;
      }

      if (Object.keys(payload).length > 0) {
        const res = await fetch("/api/project-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visitId, ...payload }),
        });

        if (res.ok) {
          const updated = await res.json();
          setVisit((prev) =>
            prev
              ? {
                  ...prev,
                  projectDetails: { ...prev.projectDetails, ...updated },
                  bill: { ...prev.bill, ...billData } as typeof prev.bill,
                  parcel: {
                    ...prev.parcel,
                    ownerName: effectiveClientName || prev.parcel.ownerName,
                  },
                }
              : prev,
          );
        } else {
          const errBody = await res.json().catch(() => ({}));
          const message =
            (errBody as { error?: string }).error ||
            "Error al guardar detalles del proyecto";
          if (!silent) toast.error(`Detalles: ${message}`);
          return;
        }
      } else {
        // No project details to save, just sync the bill from server
        setVisit((prev) =>
          prev
            ? {
                ...prev,
                bill: { ...prev.bill, ...billData } as typeof prev.bill,
                parcel: {
                  ...prev.parcel,
                  ownerName: effectiveClientName || prev.parcel.ownerName,
                },
              }
            : prev,
        );
      }

      hasChangesRef.current = false;
      if (!silent) toast.success(t.pipeline?.leadDetails?.toasts?.dataSaved || "Datos guardados");

      // Sync the server's updatedAt right after a save so the polling
      // loop's stale-detection compares against a fresh fingerprint
      // instead of the pre-save one. Without this, the next poll (15s
      // later) would falsely report "Otro usuario actualizó este
      // proyecto" because our own save changed updatedAt.
      await fetchVisitDetails(true);
    } catch {
      if (!silent) toast.error(t.pipeline?.leadDetails?.toasts?.saveError || "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) throw new Error("Upload failed");
    const data = await res.json();
    return data.url;
  };

  type BillFileField = "imageUrl" | "additionalFileUrl" | "additionalFile2Url";

  const handleBillFileUpload = async (type: BillFileField, file: File) => {
    try {
      const url = await handleUpload(file);
      // Persist the display name alongside the URL so the user can see
      // what each uploaded file is called.
      const nameKey =
        type === "additionalFileUrl"
          ? "additionalFileName"
          : type === "additionalFile2Url"
            ? "additionalFile2Name"
            : null;
      const billData: Record<string, string> = { [type]: url };
      if (nameKey) billData[nameKey] = file.name;

      const res = await fetch(`/api/visits/${visit?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bill: { upsert: { create: billData, update: billData } },
        }),
      });
      if (!res.ok) {
        toast.error(t.pipeline?.leadDetails?.toasts?.saveFileError || "Error al guardar el archivo");
        return;
      }
      setVisit((prev) => {
        if (!prev) return prev;
        // Mirror the front-of-ID URL into projectDetails.idDocumentUrl
        // so the completion percentage is updated immediately, without
        // having to wait for the next saveProjectDetailsAction call.
        const projectDetailsMirror: Record<string, string> = {};
        if (type === "additionalFileUrl" || type === "additionalFile2Url") {
          const first =
            type === "additionalFileUrl" ? url : prev.bill?.additionalFileUrl;
          const second =
            type === "additionalFile2Url" ? url : prev.bill?.additionalFile2Url;
          const arr = [];
          if (first) arr.push(first);
          if (second) arr.push(second);
          projectDetailsMirror.idDocumentUrl = JSON.stringify(arr);
        } else if (type === "imageUrl") {
          projectDetailsMirror.electricBillUrl = url;
        }

        // Save immediately to avoid losing it on next poll
        if (Object.keys(projectDetailsMirror).length > 0) {
          fetch("/api/project-details", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              visitId: visit?.id,
              ...projectDetailsMirror,
            }),
          }).catch(() => {});
        }

        return {
          ...prev,
          bill: prev.bill
            ? { ...prev.bill, ...billData }
            : ({ ...billData } as any),
          projectDetails: {
            ...(prev.projectDetails || {}),
            ...projectDetailsMirror,
          },
        };
      });
      toast.success(t.pipeline?.leadDetails?.toasts?.fileUploaded || "Archivo subido");
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.fileUploadError || "Error al subir archivo");
    }
  };

  // Clear one of the ID-del-Cliente slots (front or back) or the Power Bill.
  // Calls the same PATCH route with null values so the server clears the column.
  const handleBillFileClear = async (slot: "first" | "second" | "bill") => {
    try {
      const billData: Record<string, string | null> =
        slot === "bill"
          ? { imageUrl: null }
          : slot === "first"
            ? { additionalFileUrl: null, additionalFileName: null }
            : { additionalFile2Url: null, additionalFile2Name: null };
      const res = await fetch(`/api/visits/${visit?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bill: {
            upsert: {
              create: { phone: visit?.bill?.phone || "", ...billData },
              update: billData,
            },
          },
        }),
      });
      if (!res.ok) {
        toast.error(t.pipeline?.leadDetails?.toasts?.fileDeleteError || "Error al eliminar el archivo");
        return;
      }
      if (slot === "bill") {
        setEditFields((prev) => ({ ...prev, electricBillUrl: "" }));
        if (editFieldsRef.current) {
          editFieldsRef.current.electricBillUrl = "";
        }
      }
      setVisit((prev) => {
        if (!prev) return prev;
        const projectDetailsMirror: Record<string, string | null> = {};
        if (slot === "bill") {
          projectDetailsMirror.electricBillUrl = null;
        } else {
          const first = slot === "first" ? null : prev.bill?.additionalFileUrl;
          const second = slot === "second" ? null : prev.bill?.additionalFile2Url;
          const arr = [];
          if (first) arr.push(first);
          if (second) arr.push(second);
          projectDetailsMirror.idDocumentUrl =
            arr.length > 0 ? JSON.stringify(arr) : null;
        }

        fetch("/api/project-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitId: visit?.id,
            ...projectDetailsMirror,
          }),
        }).catch(() => {});

        return {
          ...prev,
          bill: prev.bill ? { ...prev.bill, ...billData } : (prev.bill as any),
          projectDetails: {
            ...(prev.projectDetails || {}),
            ...projectDetailsMirror,
          } as any,
        };
      });
      toast.success(t.pipeline?.leadDetails?.toasts?.fileDeleted || "Archivo eliminado");
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.fileDeleteError || "Error al eliminar el archivo");
    }
  };

  const handleFileUploadField = async (
    fieldName: string,
    fileOrFiles: File | File[],
  ) => {
    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    if (files.length === 0) return;

    if (fieldName === "idDocumentUrl") {
      if (files.length === 1) {
        if (!visit?.bill?.additionalFileUrl) {
          return handleBillFileUpload("additionalFileUrl", files[0]);
        } else {
          return handleBillFileUpload("additionalFile2Url", files[0]);
        }
      } else {
        await handleBillFileUpload("additionalFileUrl", files[0]);
        if (files[1]) {
          await handleBillFileUpload("additionalFile2Url", files[1]);
        }
        return;
      }
    }
    if (fieldName === "electricBillUrl") {
      return handleBillFileUpload("imageUrl", files[0]);
    }

    const toastId = toast.loading(
      files.length > 1
        ? `Subiendo ${files.length} archivos...`
        : "Subiendo archivo...",
    );

    try {
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      const uploadedUrls: string[] = data.urls || (data.url ? [data.url] : []);
      if (uploadedUrls.length === 0) throw new Error("No URL returned");

      const isMultiple =
        fieldName === "propertyPhotosJson" ||
        fieldName.toLowerCase().includes("photo") ||
        fieldName.toLowerCase().includes("foto");

      let finalVal: string;

      if (isMultiple) {
        const current =
          visit?.projectDetails?.[fieldName] || editFields[fieldName];
        let arr: string[] = [];
        if (current) {
          try {
            const parsed = JSON.parse(String(current));
            if (Array.isArray(parsed)) arr = parsed;
            else arr = [String(current)];
          } catch {
            arr = [String(current)];
          }
        }
        arr = [...arr, ...uploadedUrls];
        finalVal = JSON.stringify(arr);
      } else {
        finalVal = uploadedUrls[0];
      }

      const updated = {
        ...(visit?.projectDetails || {}),
        [fieldName]: finalVal,
      };
      setVisit((prev) => (prev ? { ...prev, projectDetails: updated } : prev));

      setEditFields((prev) => ({ ...prev, [fieldName]: finalVal }));
      if (editFieldsRef.current) {
        editFieldsRef.current[fieldName] = finalVal;
      }

      await fetch("/api/project-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId, [fieldName]: finalVal }),
      });
      toast.dismiss(toastId);
      toast.success(
        files.length > 1
          ? `${files.length} archivos subidos`
          : (t.pipeline?.leadDetails?.toasts?.fileUploaded || "Archivo subido"),
      );
    } catch {
      toast.dismiss(toastId);
      toast.error(
        t.pipeline?.leadDetails?.toasts?.fileUploadError ||
          "Error al subir archivo",
      );
    }
  };

  const handleFileRemoveField = async (
    fieldName: string,
    urlToRemove: string,
  ) => {
    try {
      const current =
        visit?.projectDetails?.[fieldName] || editFields[fieldName];
      let finalVal: string | null = null;
      if (current) {
        try {
          const parsed = JSON.parse(String(current));
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter((u: string) => u !== urlToRemove);
            finalVal = filtered.length > 0 ? JSON.stringify(filtered) : null;
          }
        } catch {
          if (String(current) !== urlToRemove) {
            finalVal = String(current);
          }
        }
      }

      const updated = {
        ...(visit?.projectDetails || {}),
        [fieldName]: finalVal,
      };
      setVisit((prev) => {
        if (!prev) return prev;
        const nextBill =
          fieldName === "electricBillUrl" && !finalVal && prev.bill
            ? { ...prev.bill, imageUrl: null }
            : prev.bill;
        return { ...prev, projectDetails: updated, bill: nextBill };
      });
      setEditFields((prev) => ({ ...prev, [fieldName]: finalVal || "" }));
      if (editFieldsRef.current) {
        editFieldsRef.current[fieldName] = finalVal || "";
      }

      await fetch("/api/project-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId, [fieldName]: finalVal }),
      });
      if (fieldName === "electricBillUrl" && !finalVal && visit?.bill) {
        await fetch(`/api/visits/${visitId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bill: {
              upsert: {
                create: { phone: visit.bill.phone || "", imageUrl: null },
                update: { imageUrl: null },
              },
            },
          }),
        }).catch(() => {});
      }
      toast.success("Foto eliminada");
    } catch {
      toast.error("Error al eliminar foto");
    }
  };

  const handleRequestClose = async () => {
    const mergedDetails: Record<string, unknown> = {
      ...(visit?.projectDetails || {}),
      ...editFieldsRef.current,
    };
    const missingPriceProjects: string[] = [];
    for (const vp of visit?.projects || []) {
      const ptName = vp.projectType?.name || "";
      if (!ptName || ptName.toLowerCase() === "campos comunes") continue;
      const mapping = getProjectTypeFinanceMapping(ptName);
      const val = toFiniteNumber(mergedDetails[mapping.saleKey]);
      if (val <= 0) {
        missingPriceProjects.push(ptName);
      }
    }
    if (missingPriceProjects.length > 0) {
      toast.error(
        `Ingresa un Precio de Venta ($) mayor a 0 para: ${missingPriceProjects.join(", ")}`,
      );
      return;
    }

    try {
      const res = await fetch(`/api/visits/${visitId}/request-close`, {
        method: "POST",
      });
      if (res.ok) {
        // Persistir timestamp en contractFields para saber que fue solicitado
        let existing: Record<string, unknown> = {};
        if (visit?.contractFields) {
          try {
            existing = JSON.parse(visit.contractFields);
          } catch {
            /* */
          }
        }
        existing.closeRequestedAt = new Date().toISOString();
        await fetch(`/api/visits/${visitId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contractFields: JSON.stringify(existing) }),
        });
        toast.success(t.pipeline?.leadDetails?.toasts?.closeRequested || "Solicitud de cierre enviada a los administradores");
        fetchVisitDetails();
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.closeRequestError || "Error al solicitar cierre");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.closeRequestError || "Error al solicitar cierre");
    }
  };

  const handleCloseProject = async () => {
    try {
      const res = await fetch(`/api/visits/${visitId}/close`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        toast.success(t.pipeline?.leadDetails?.toasts?.projectClosed || "Proyecto cerrado exitosamente");
        fetchVisitDetails();
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.closeProjectError || "Error al cerrar proyecto");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.closeProjectError || "Error al cerrar proyecto");
    }
  };

  const handleReturnLead = async () => {
    try {
      const res = await fetch(`/api/visits/${visitId}/return`, {
        method: "POST",
      });
      if (res.ok) {
        toast.success(t.pipeline?.leadDetails?.toasts?.projectReturned || "Proyecto devuelto para edición exitosamente");
        fetchVisitDetails(true);
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.returnProjectError || "Error al devolver proyecto");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.returnProjectError || "Error al devolver proyecto");
    }
  };

  const handleCancelProjectAction = async () => {
    const reason = prompt(t.pipeline?.leadDetails?.dialogs?.cancelReasonPrompt || "Motivo de cancelación:");
    if (!reason) return;
    try {
      const res = await fetch(`/api/visits/${visitId}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (res.ok) {
        toast.success(t.pipeline?.leadDetails?.toasts?.projectCancelled || "Proyecto cancelado");
        fetchVisitDetails();
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.cancelProjectError || "Error al cancelar proyecto");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.cancelProjectError || "Error al cancelar proyecto");
    }
  };

  const handleUncancel = async () => {
    try {
      const res = await fetch(`/api/visits/${visitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: "PROJECT",
          cancelledAt: null,
          cancellationReason: null,
        }),
      });
      if (res.ok) {
        toast.success(t.pipeline?.leadDetails?.toasts?.projectUncancelled || "Proyecto descancelado");
        fetchVisitDetails();
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.uncancelError || "Error al descancelar");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.uncancelError || "Error al descancelar");
    }
  };

  const handleDeleteProject = async () => {
    if (
      !confirm(
        t.pipeline?.leadDetails?.dialogs?.deleteProjectConfirm || "¿Estás seguro de eliminar este proyecto? Esta acción no se puede deshacer.",
      )
    )
      return;
    try {
      const res = await fetch(`/api/visits/${visitId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success(t.pipeline?.leadDetails?.toasts?.projectDeleted || "Proyecto eliminado");
        router.push("/dashboard");
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.deleteError || "Error al eliminar");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.deleteError || "Error al eliminar");
    }
  };

  const handleStartProject = async () => {
    if (!visit || startingProject) return;
    if (!visit.projects?.length) {
      toast.error(
        "Debes seleccionar al menos un tipo de proyecto antes de iniciar el proyecto",
      );
      return;
    }
    setStartingProject(true);
    try {
      let uploadedBillUrl = visit.bill?.imageUrl || null;
      let uploadedIdUrl = visit.bill?.additionalFileUrl || null;

      editFieldsRef.current.electricBillUrl = uploadedBillUrl || "";
      editFieldsRef.current.idDocumentUrl = uploadedIdUrl || "";
      editFieldsRef.current.clientName =
        visit.bill?.clientName || editFieldsRef.current.clientName || "";
      editFieldsRef.current.clientEmail =
        visit.bill?.clientEmail || editFieldsRef.current.clientEmail || "";
      editFieldsRef.current.address =
        visit.parcel?.address || editFieldsRef.current.address || "";

      await saveProjectDetailsAction(true);

      const res = await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "PROJECT", scheduledAt: null }),
      });
      if (res.ok) {
        toast.success(t.pipeline?.leadDetails?.toasts?.projectStarted || "Proyecto iniciado");
        fetchVisitDetails();

        const chatRes = await fetch(`/api/visits/${visit.id}/create-chat`, {
          method: "POST",
        });
        if (chatRes.ok) {
          const chatRoom = await chatRes.json();
          setVisit((prev) =>
            prev ? { ...prev, chatRoom: { id: chatRoom.id } } : prev,
          );

          const hasSolar =
            visit.projects?.some((p) =>
              p.projectType.name.toLowerCase().includes("panel solar"),
            ) ?? false;

          if (role === "CLOSER") {
            fetch("/api/notifications", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                title: "Nuevo proyecto iniciado",
                body: `El closer ha iniciado un nuevo proyecto en ${visit.parcel.address}`,
                link: `/lead/${visit.id}`,
              }),
            }).catch(() => {});
          } else if (role === "SETTER" || role === "SETTER_JR") {
            if (hasSolar && visit.closer) {
              fetch("/api/notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  title: "Nuevo proyecto iniciado",
                  body: `Se ha iniciado un nuevo proyecto en ${visit.parcel.address}`,
                  link: `/lead/${visit.id}`,
                }),
              }).catch(() => {});
              fetch("/api/notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userId: visit.closer.id,
                  title: "Nuevo proyecto iniciado",
                  body: `Se ha iniciado un nuevo proyecto en ${visit.parcel.address}`,
                  link: `/lead/${visit.id}`,
                }),
              }).catch(() => {});
            } else {
              fetch("/api/notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  title: "Nuevo proyecto iniciado",
                  body: `Se ha iniciado un nuevo proyecto en ${visit.parcel.address}`,
                  link: `/lead/${visit.id}`,
                }),
              }).catch(() => {});
            }
          }
        }
      } else {
        toast.error(t.pipeline?.leadDetails?.toasts?.startProjectError || "Error al iniciar proyecto");
      }
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.startProjectError || "Error al iniciar proyecto");
    }
  };

  const handleAddLeadTag = async (tag: { name: string; color: string }) => {
    if (!visit?.parcel?.id) return;
    if (leadTags.some((t) => t.name === tag.name)) return;
    const newTags = [...leadTags, { name: tag.name, color: tag.color }];
    setLeadTags(newTags);
    try {
      await fetch(`/api/parcels/${visit.parcel.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parcelTags: JSON.stringify(newTags) }),
      });
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.saveTagError || "Error al guardar etiqueta");
      setLeadTags(leadTags);
    }
  };

  const handleRemoveLeadTag = async (tagName: string) => {
    if (!visit?.parcel?.id) return;
    const newTags = leadTags.filter((t) => t.name !== tagName);
    setLeadTags(newTags);
    try {
      await fetch(`/api/parcels/${visit.parcel.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parcelTags: JSON.stringify(newTags) }),
      });
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.deleteTagError || "Error al eliminar etiqueta");
      setLeadTags(leadTags);
    }
  };

  const handleToggleTag = async (tag: string) => {
    if (tagSaving) return;
    const newTag = postCloseTags === tag ? "" : tag;

    if (newTag === "Finalizado") {
      if (!window.confirm(t.pipeline?.leadDetails?.dialogs?.finalizeProjectConfirm || "¿Quiere finalizar este proyecto?")) {
        return;
      }
    }

    const prevTags = postCloseTags;
    setPostCloseTags(newTag);
    setTagSaving(true);
    try {
      let existing: Record<string, unknown> = {};
      if (visit?.contractFields) {
        try {
          existing = JSON.parse(visit.contractFields);
        } catch {
          /* */
        }
      }
      existing.postCloseTags = newTag;
      await fetch(`/api/visits/${visitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractFields: JSON.stringify(existing) }),
      });
      toast.success(t.pipeline?.leadDetails?.toasts?.tagsUpdated || "Tags actualizados");
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.updateTagsError || "Error al actualizar tags");
      setPostCloseTags(prevTags);
    } finally {
      setTagSaving(false);
    }
  };

  const createChatIfNeeded = async () => {
    if (!visit) return;
    if (visit.chatRoom?.id) return;
    if (role === "PARTNER") return;
    if (creatingChatRef.current) return;
    creatingChatRef.current = true;
    setCreatingChat(true);
    try {
      const res = await fetch(`/api/visits/${visitId}/create-chat`, {
        method: "POST",
      });
      if (res.ok) {
        const chatRoom = await res.json();
        setVisit((prev) =>
          prev ? { ...prev, chatRoom: { id: chatRoom.id } } : prev,
        );
      }
    } catch {
      /* skip */
    } finally {
      creatingChatRef.current = false;
      setCreatingChat(false);
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    router.replace(`?tab=${tab}`, { scroll: false });
    if (tab === "chat" && visit && !visit.chatRoom?.id && role !== "PARTNER") {
      createChatIfNeeded();
    }
  };

  const mergedDetails = {
    ...((visit?.projectDetails as Record<string, unknown>) || {}),
    ...editFields,
    electricBillUrl:
      editFields.electricBillUrl ||
      (visit?.projectDetails as Record<string, unknown>)?.electricBillUrl ||
      visit?.bill?.imageUrl,
    idDocumentUrl:
      editFields.idDocumentUrl ||
      (visit?.projectDetails as Record<string, unknown>)?.idDocumentUrl ||
      visit?.bill?.additionalFileUrl,
  };
  const selectedProjectNames =
    visit?.projects?.map((p) => p.projectType.name) || [];
  const hasPanelSolar = selectedProjectNames.some((name) =>
    name.toLowerCase().includes("panel solar"),
  );

  const progress = calculateProjectCompletion(
    mergedDetails as Record<string, unknown>,
    fieldMetas,
    visit?.stage,
    hasPanelSolar,
  );
  const isAdmin = role === "ADMIN";

  // Detectar si ya se solicitó el cierre
  const closeRequested = (() => {
    if (!visit?.contractFields) return false;
    try {
      return !!JSON.parse(visit.contractFields)?.closeRequestedAt;
    } catch {
      return false;
    }
  })();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!visit) {
    return (
      <motion.div
        className="text-center py-12"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <p className="text-on-surface-variant">{t.pipeline?.leadDetails?.labels?.projectNotFound || "No se encontró el proyecto"}</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => router.push("/dashboard")}
        >
          {t.common?.back || "Volver"}
        </Button>
      </motion.div>
    );
  }

  const STAGE_I18N_KEYS: Record<
    string,
    "leads" | "potentialLeads" | "inProject" | "closed" | "cancelled"
  > = {
    IN_PROGRESS: "leads",
    PROPOSAL_ACCEPTED: "potentialLeads",
    PROJECT: "inProject",
    CLOSED: "closed",
    CANCELLED: "cancelled",
  };
  const stageLabel =
    t.pipeline?.columns?.[STAGE_I18N_KEYS[visit.stage]] ||
    STAGE_LABELS[visit.stage] ||
    visit.stage;
  const stageColor =
    STAGE_COLORS[visit.stage] || "bg-gray-100 text-gray-700 border-gray-300";

  return (
    <div className="space-y-6 pb-8">
      <motion.header
        className="flex items-center gap-3"
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
      >
        <button
          onClick={() => router.back()}
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container-high"
        >
          <ArrowLeft className="w-5 h-5 text-primary" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <MapPin className="w-4 h-4 text-primary" />
            <h1 className="font-headline text-xl font-bold text-on-surface">
              {visit.parcel.address}
            </h1>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${stageColor}`}
            >
              {stageLabel}
            </span>
          </div>
          {(visit.bill?.clientName || visit.parcel.ownerName) && (
            <p className="text-sm text-on-surface-variant mt-1">
              {visit.bill?.clientName || visit.parcel.ownerName}
            </p>
          )}
        </div>
      </motion.header>

      <div className="flex border-b border-outline-variant/30 overflow-x-auto gap-0">
        {[
          {
            key: "datos",
            label: t.pipeline?.tabs?.datos || "Datos",
            icon: Pencil,
          },
          {
            key: "archivos",
            label: t.pipeline?.tabs?.archivos || "Archivos",
            icon: FileText,
          },
          {
            key: "contratos",
            label: t.pipeline?.tabs?.contratos || "Contratos",
            icon: FileText,
          },
          {
            key: "chat",
            label: t.pipeline?.tabs?.chat || "Chat",
            icon: MessageSquare,
          },
          {
            key: "historial",
            label: t.pipeline?.tabs?.historial || "Historial",
            icon: Clock,
          },
        ]
          .filter((tab) => {
            if (
              (tab.key === "contratos" || tab.key === "historial") &&
              role === "PARTNER"
            )
              return false;
            if (
              visit?.stage === "CANCELLED" &&
              role !== "ADMIN" &&
              tab.key !== "datos" &&
              tab.key !== "historial"
            )
              return false;
            return true;
          })
          .map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`flex items-center gap-1.5 px-4 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        {visit.parcel?.id && role !== "PARTNER" && (
          <button
            onClick={() => {
              const metadata = visit.parcel?.metadata
                ? (() => {
                    try {
                      return JSON.parse(visit.parcel.metadata);
                    } catch {
                      return null;
                    }
                  })()
                : null;
              if (metadata?.isManual) {
                toast.info(t.pipeline?.leadDetails?.toasts?.manualLeadNoParcel || "Lead creado manualmente, no tiene parcela");
              } else if (visit.parcel?.id) {
                router.push(`/map?highlight=${visit.parcel.id}&autoOpen=true`);
              }
            }}
            className="flex items-center gap-1.5 px-4 py-3 text-sm font-semibold border-b-2 border-transparent text-on-surface-variant hover:text-on-surface transition-all whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            {t.pipeline?.tabs?.mapa || "Ubicación en mapa"}
          </button>
        )}
        {visit.stage === "PROPOSAL_ACCEPTED" &&
          role !== "ADMIN" &&
          role !== "PARTNER" && (
            <button
              onClick={handleStartProject}
              disabled={startingProject}
              className="ml-auto flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all whitespace-nowrap shrink-0"
            >
              {startingProject ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              {startingProject
                ? t.pipeline?.leadDetails?.labels?.starting || "Iniciando..."
                : t.pipeline?.leadDetails?.labels?.startProject || "Comenzar Proyecto"}
            </button>
          )}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "datos" && (
          <TabContent key="datos">
            {visit.stage !== "PROJECT" &&
              visit.stage !== "CLOSED" &&
              visit.stage !== "PROPOSAL_ACCEPTED" && (
                <>
                  <DatosLeadPanel
                    visit={visit}
                    editFields={editFields}
                    onFieldChange={handleFieldChange}
                    onUpload={handleUpload}
                    onRefresh={() => fetchVisitDetails(true)}
                    leadTags={leadTags}
                    notAvailTags={notAvailTags}
                    onAddTag={handleAddLeadTag}
                    onRemoveTag={handleRemoveLeadTag}
                    onBillFileUpload={handleBillFileUpload}
                    onBillFileClear={handleBillFileClear}
                    role={role}
                  />
                  <div className="mt-6">
                    <NotesPanel
                      visitId={visitId}
                      parcelId={visit?.parcel?.id}
                      visitCreatedAt={visit?.createdAt}
                    />
                  </div>
                </>
              )}

            {visit.stage === "IN_PROGRESS" && !visit.scheduledAt && (
              <div className="mt-6 glass-panel rounded-xl p-6 space-y-4">
                <h3 className="font-semibold text-lg flex items-center gap-2 text-on-surface">
                  <Calendar className="w-5 h-5 text-primary" />
                  {t.pipeline?.leadDetails?.panels?.scheduleAppointment || "Agendar Cita"}
                </h3>

                {showScheduleCloserDropdown && (
                  <select
                    value={scheduleCloserId}
                    onChange={(e) => {
                      setScheduleCloserId(e.target.value);
                      setScheduleDate("");
                      setScheduleTime("");
                    }}
                    className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary outline-none text-on-surface"
                  >
                    <option value="">-- {t.pipeline?.leadDetails?.labels?.selectCloser || "Selecciona un Closer"} --</option>
                    {scheduleClosers.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}

                {((showScheduleCloserDropdown && scheduleCloserId) ||
                  scheduleIsSelfAssigned) && (
                  <SlotPicker
                    userId={
                      scheduleIsSelfAssigned
                        ? Number(session?.user?.id)
                        : Number(scheduleCloserId)
                    }
                    selectedDate={scheduleDate || undefined}
                    selectedTime={scheduleTime || undefined}
                    onSelect={(date, time) => {
                      setScheduleDate(date);
                      setScheduleTime(time);
                    }}
                  />
                )}

                <Button
                  onClick={handleScheduleVisit}
                  disabled={scheduleSaving || !scheduleDate || !scheduleTime}
                  className="w-full"
                >
                  {scheduleSaving ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Calendar className="w-5 h-5" />
                  )}
                  {t.pipeline?.leadDetails?.labels?.createPotentialLead || "Crear Lead Potencial"}
                </Button>
              </div>
            )}

            {visit.stage === "PROPOSAL_ACCEPTED" && (
              <>
                <DatosProjectFieldsPanel
                  visit={visit}
                  editFields={editFields}
                  onFieldChange={handleFieldChange}
                  onSave={saveProjectDetailsAction}
                  saving={saving}
                  fieldMetas={fieldMetas}
                  fieldMetasByProject={fieldMetasByProject}
                  selectedProjectNames={selectedProjectNames}
                  onFileFieldUpload={handleFileUploadField}
                  onFileFieldRemove={handleFileRemoveField}
                  onUpload={handleUpload}
                  onRefresh={() => fetchVisitDetails(true)}
                  role={role}
                  showBillSection
                  leadTags={leadTags}
                  notAvailTags={notAvailTags}
                  onAddTag={handleAddLeadTag}
                  onRemoveTag={handleRemoveLeadTag}
                  onBillFileUpload={handleBillFileUpload}
                  onBillFileClear={handleBillFileClear}
                  repUsers={repUsers}
                />
                <div className="mt-6">
                  <NotesPanel
                    visitId={visitId}
                    parcelId={visit?.parcel?.id}
                    visitCreatedAt={visit?.createdAt}
                  />
                </div>
              </>
            )}

            {visit.stage === "PROJECT" && (
              <>
                <DatosProjectPanel
                  visit={visit}
                  editFields={editFields}
                  onFieldChange={handleFieldChange}
                  onSave={saveProjectDetailsAction}
                  saving={saving}
                  fieldMetas={fieldMetas}
                  fieldMetasByProject={fieldMetasByProject}
                  selectedProjectNames={selectedProjectNames}
                  progress={progress}
                  role={role}
                  closeRequested={closeRequested}
                  onRequestClose={handleRequestClose}
                  onCloseProject={handleCloseProject}
                  onCancelProject={handleCancelProjectAction}
                  onReturnLead={handleReturnLead}
                  onFileFieldUpload={handleFileUploadField}
                  onFileFieldRemove={handleFileRemoveField}
                  onBillFileUpload={handleBillFileUpload}
                  onBillFileClear={handleBillFileClear}
                  repUsers={repUsers}
                />
                <div className="mt-6">
                  <NotesPanel
                    visitId={visitId}
                    parcelId={visit?.parcel?.id}
                    visitCreatedAt={visit?.createdAt}
                    disabled={closeRequested}
                  />
                </div>
                {isAdmin && (
                  <div className="mt-6 flex gap-3">
                    <Button
                      onClick={handleCancelProjectAction}
                      variant="danger"
                      disabled={saving}
                      className="flex-1"
                    >
                      <X className="w-4 h-4" />
                      {t.pipeline?.leadDetails?.labels?.cancelProject || "Cancelar Proyecto"}
                    </Button>
                  </div>
                )}
              </>
            )}

            {visit.stage === "CLOSED" && (
              <>
                <DatosClosedPanel
                  visit={visit}
                  fieldMetas={fieldMetas}
                  fieldMetasByProject={fieldMetasByProject}
                  selectedProjectNames={selectedProjectNames}
                  postCloseTags={postCloseTags}
                  onToggleTag={handleToggleTag}
                  tagSaving={tagSaving}
                  isAdmin={isAdmin}
                  role={role}
                  onRefresh={fetchVisitDetails}
                />
                <div className="mt-6">
                  <NotesPanel
                    visitId={visitId}
                    parcelId={visit?.parcel?.id}
                    visitCreatedAt={visit?.createdAt}
                    disabled={true}
                  />
                </div>
              </>
            )}

            {visit.stage === "CANCELLED" && (
              <DatosCancelledPanel
                visit={visit}
                isAdmin={isAdmin}
                onUncancel={handleUncancel}
                onDelete={handleDeleteProject}
              />
            )}
          </TabContent>
        )}

        {activeTab === "archivos" && (
          <TabContent key="archivos">
            <ArchivosPanel
              visit={visit}
              role={role}
              onUpdate={async () => {
                try {
                  const res = await fetch(`/api/visits/${visitId}/details`);
                  if (res.ok) setVisit(await res.json());
                } catch {}
              }}
            />
          </TabContent>
        )}

        {activeTab === "contratos" && (
          <TabContent key="contratos">
            <div className="w-full">
              <ContractModal
                isOpen={true}
                onClose={() => {}}
                visitId={visitId}
                inline={true}
                isTraineeLead={visit.setter?.role === "SETTER"}
              />
            </div>
          </TabContent>
        )}

        {activeTab === "chat" && (
          <TabContent key="chat">
            {creatingChat && !visit.chatRoom?.id ? (
              <div className="flex flex-col items-center justify-center py-12 glass-panel rounded-xl gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-on-surface-variant">
                  {t.common?.loading || "Cargando..."}
                </p>
              </div>
            ) : (
              <ChatInterface
                initialRoomId={visit.chatRoom?.id ?? null}
                hideRoomList
              />
            )}
          </TabContent>
        )}

        {activeTab === "historial" && (
          <TabContent key="historial">
            <HistorialPanel history={history} loading={historyLoading} />
          </TabContent>
        )}
      </AnimatePresence>

      {activeTab !== "chat" &&
        !closeRequested &&
        visit?.stage !== "CANCELLED" &&
        role !== "ADMIN" && (
          <>
            <div className="fixed bottom-24 right-6 z-[60]">
              <Button
                onClick={() => setShowSaveConfirm(true)}
                className="shadow-xl rounded-full px-6 py-3 gap-2"
              >
                <Save className="w-5 h-5" />
                {t.pipeline?.leadDetails?.labels?.saveChanges || "Guardar Cambios"}
              </Button>
            </div>
            <Modal
              isOpen={showSaveConfirm}
              onClose={() => setShowSaveConfirm(false)}
              title={t.pipeline?.leadDetails?.labels?.saveChanges || "Guardar Cambios"}
            >
              <div className="space-y-4">
                <p className="text-on-surface">
                  {t.pipeline?.leadDetails?.labels?.wantToSave || "¿Quieres guardar los cambios realizados?"}
                </p>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setShowSaveConfirm(false)}
                    className="flex-1"
                  >
                    {t.common?.cancel || "Cancelar"}
                  </Button>
                  <Button
                    onClick={async () => {
                      setShowSaveConfirm(false);
                      setSaving(true);
                      try {
                        let billUrl =
                          editFields.electricBillUrl ||
                          visit?.bill?.imageUrl ||
                          "";
                        let idUrl =
                          editFields.idDocumentUrl ||
                          visit?.bill?.additionalFileUrl ||
                          "";
                        if (pendingBillFile) {
                          billUrl = await handleUpload(pendingBillFile);
                          setEditFields((prev) => ({
                            ...prev,
                            electricBillUrl: billUrl,
                          }));
                          setPendingBillFile(null);
                        }
                        if (pendingIdFile) {
                          idUrl = await handleUpload(pendingIdFile);
                          setEditFields((prev) => ({
                            ...prev,
                            idDocumentUrl: idUrl,
                          }));
                          setPendingIdFile(null);
                        }
                        const payload: Record<string, unknown> = {
                          ...editFields,
                        };
                        if (visit?.bill?.imageUrl)
                          payload.electricBillUrl =
                            payload.electricBillUrl || visit.bill.imageUrl;
                        if (visit?.bill?.additionalFileUrl)
                          payload.idDocumentUrl =
                            payload.idDocumentUrl ||
                            visit.bill.additionalFileUrl;
                        if (!payload.clientName || payload.clientName === "")
                          payload.clientName = visit?.bill?.clientName || "";
                        if (!payload.clientEmail || payload.clientEmail === "")
                          payload.clientEmail = visit?.bill?.clientEmail || "";
                        if (!payload.address || payload.address === "")
                          payload.address = visit?.parcel?.address || "";
                        Object.keys(payload).forEach((k) => {
                          if (
                            k.startsWith("_bill") ||
                            payload[k] === "" ||
                            payload[k] === null
                          )
                            delete payload[k];
                        });
                        if (
                          payload.closingDate &&
                          typeof payload.closingDate === "string"
                        )
                          payload.closingDate = new Date(
                            payload.closingDate,
                          ).toISOString();
                        if (
                          payload.siteSurveyDate &&
                          typeof payload.siteSurveyDate === "string"
                        )
                          payload.siteSurveyDate = new Date(
                            payload.siteSurveyDate,
                          ).toISOString();
                        if (Object.keys(payload).length > 0) {
                          const pRes = await fetch("/api/project-details", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ visitId, ...payload }),
                          });
                          if (!pRes.ok) {
                            const errBody = await pRes.json().catch(() => ({}));
                            throw new Error(
                              errBody.error ||
                                "Error al guardar detalles del proyecto",
                            );
                          }
                        }
                        const billData: Record<string, string | null> = {
                          phone:
                            editFields._billPhone?.trim() ||
                            visit?.bill?.phone ||
                            "",
                          clientName:
                            editFields._billClientName?.trim() ||
                            visit?.bill?.clientName ||
                            null,
                          clientEmail:
                            editFields._billClientEmail?.trim() ||
                            visit?.bill?.clientEmail ||
                            null,
                          notes:
                            editFields._billNotes?.trim() ||
                            visit?.bill?.notes ||
                            null,
                          imageUrl: billUrl || visit?.bill?.imageUrl || null,
                          additionalFileUrl:
                            idUrl || visit?.bill?.additionalFileUrl || null,
                        };
                        let currentContractFields: any = {};
                        try {
                          if (visit?.contractFields)
                            currentContractFields = JSON.parse(
                              visit.contractFields,
                            );
                        } catch {}
                        currentContractFields.draftSchedule = {
                          date: scheduleDate || "",
                          time: scheduleTime || "",
                          closerId: scheduleCloserId || "",
                        };
                        await fetch(`/api/visits/${visit?.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            bill: {
                              upsert: { create: billData, update: billData },
                            },
                            contractFields: JSON.stringify(
                              currentContractFields,
                            ),
                          }),
                        });
                        toast.success(t.pipeline?.leadDetails?.toasts?.changesSaved || "Cambios guardados");
                        fetchVisitDetails(true);
                      } catch (error: any) {
                        toast.error(error.message || "Error al guardar");
                      } finally {
                        setSaving(false);
                      }
                    }}
                    disabled={saving}
                    className="flex-1"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {t.pipeline?.leadDetails?.labels?.confirmSaveButton || "Sí, guardar"}
                  </Button>
                </div>
              </div>
            </Modal>
          </>
        )}
    </div>
  );
}

function TabContent({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.div>
  );
}

function RequiredBadge({ required }: { required?: boolean }) {
  const { t } = useLocale();
  if (required === undefined) return null;
  if (required) {
    return (
      <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-primary/15 text-primary border border-primary/30">
        {t.common?.required || "Obligatorio"}
      </span>
    );
  }
  return (
    <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-surface-container-high text-on-surface-variant border border-outline-variant/50">
      {t.common?.optional || "Opcional"}
    </span>
  );
}

function FieldRow({
  label,
  value,
  field,
  type,
  onChange,
  onBlur,
  readOnly,
  isFile,
  onFileUpload,
  onFileRemove,
  fileUrl,
  required,
  repUsers,
}: {
  label: string;
  value: string;
  field: string;
  type?: string;
  onChange?: (key: string, v: string) => void;
  onBlur?: () => void;
  readOnly?: boolean;
  isFile?: boolean;
  onFileUpload?: (fieldName: string, file: File | File[]) => void;
  onFileRemove?: (fieldName: string, url: string) => void;
  fileUrl?: string;
  required?: boolean;
  repUsers?: { id: number; name: string; role: string }[];
}) {
  const { t } = useLocale();
  if (readOnly && !isFile) {
    return <ReadOnlyField label={label} value={value || "-"} />;
  }

  if (isFile) {
    let urls: string[] = [];
    if (fileUrl) {
      if (
        field === "propertyPhotosJson" ||
        field === "idDocumentUrl" ||
        type === "photos" ||
        field.toLowerCase().includes("photo") ||
        field.toLowerCase().includes("foto")
      ) {
        try {
          const parsed = JSON.parse(fileUrl);
          if (Array.isArray(parsed)) urls = parsed;
          else urls = [fileUrl];
        } catch {
          urls = [fileUrl];
        }
      } else {
        urls = [fileUrl];
      }
    }

    const isMultiple =
      field === "propertyPhotosJson" ||
      type === "photos" ||
      field.toLowerCase().includes("photo") ||
      field.toLowerCase().includes("foto");

    let maxFiles = isMultiple ? 50 : 1;
    if (field === "idDocumentUrl") maxFiles = 2;

    const canUploadMore = !readOnly && urls.length < maxFiles;

    if (urls.length === 0 && readOnly) {
      return (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
            {label}
            <RequiredBadge required={required} />
          </label>
          <p className="text-sm text-on-surface-variant italic">
            {t.common?.notUploaded || "No subido"}
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
          {label}
          <RequiredBadge required={required} />
          {urls.length > 0 && isMultiple && (
            <span className="text-[11px] font-normal text-on-surface-variant">
              ({urls.length} {urls.length === 1 ? "foto" : "fotos"})
            </span>
          )}
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          {urls.map((u, i) => (
            <div
              key={i}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-outline-variant bg-surface-container-low hover:bg-surface-container transition-colors text-xs"
            >
              <a
                href={u}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline flex items-center gap-1 max-w-[150px] truncate"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />{" "}
                <span className="truncate">
                  {urls.length > 1
                    ? `${t.common?.view || "Ver"} ${i + 1}`
                    : t.common?.view || "Ver"}
                </span>
              </a>
              {!readOnly && onFileRemove && (
                <button
                  type="button"
                  onClick={() => onFileRemove(field, u)}
                  className="text-on-surface-variant hover:text-red-500 transition-colors p-0.5 rounded"
                  title="Eliminar archivo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {canUploadMore && (
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-dashed border-outline-variant hover:border-primary hover:text-primary text-xs text-on-surface-variant transition-colors group">
              <Upload className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              <span>
                {isMultiple
                  ? urls.length > 0
                    ? "+ Agregar más fotos"
                    : "Seleccionar fotos"
                  : t.common?.upload || "Subir"}
              </span>
              <input
                type="file"
                multiple={isMultiple}
                accept={
                  isMultiple
                    ? "image/*"
                    : "image/*,.pdf,application/pdf"
                }
                className="sr-only"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0 && onFileUpload) {
                    onFileUpload(field, isMultiple ? files : files[0]);
                  }
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </div>
    );
  }

  if (type === "date") {
    return (
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
          {label}
          <RequiredBadge required={required} />
        </label>
        <input
          type="date"
          value={value}
          onChange={(e) => onChange?.(field, e.target.value)}
          onBlur={onBlur}
          readOnly={readOnly}
          className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary outline-none text-on-surface transition-colors"
        />
      </div>
    );
  }

  if (field.endsWith("PaymentMethod")) {
    return (
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
          {label}
          <RequiredBadge required={required} />
        </label>
        <select
          value={value}
          onChange={(e) => onChange?.(field, e.target.value)}
          onBlur={onBlur}
          disabled={readOnly}
          className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary outline-none text-on-surface transition-colors"
        >
          <option value="">{t.common?.selectOption || "Seleccionar..."}</option>
          <option value="Cash">Cash</option>
          <option value="Transferencia">{t.pipeline?.leadDetails?.paymentOptions?.transfer || "Transferencia"}</option>
          <option value="Cheques">{t.pipeline?.leadDetails?.paymentOptions?.checks || "Cheques"}</option>
          <option value="LightReach">LightReach</option>
          <option value="SkyLight">SkyLight</option>
          <option value="SunGage">SunGage</option>
          <option value="Sunrise Capital">Sunrise Capital</option>
          <option value="Foundations Finance">Foundations Finance</option>
          <option value="Tarjeta de Crédito TDC">{t.pipeline?.leadDetails?.paymentOptions?.creditCard || "Tarjeta de Crédito TDC"}</option>
          <option value="Otro">{t.pipeline?.leadDetails?.paymentOptions?.other || "Otro"}</option>
        </select>
      </div>
    );
  }

  if (field === "waterSystemType") {
    return (
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
          {label}
          <RequiredBadge required={required} />
        </label>
        <select
          value={value}
          onChange={(e) => onChange?.(field, e.target.value)}
          onBlur={onBlur}
          disabled={readOnly}
          className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary outline-none text-on-surface transition-colors"
        >
          <option value="">{t.common?.selectOption || "Seleccionar..."}</option>
          <option value="Sistema completo">{t.pipeline?.leadDetails?.waterOptions?.fullSystem || "Sistema completo"}</option>
          <option value="Softener">Softener</option>
          <option value="R.O">R.O</option>
          <option value="Sistema de pozo">{t.pipeline?.leadDetails?.waterOptions?.wellSystem || "Sistema de pozo"}</option>
        </select>
      </div>
    );
  }

  if (
    type === "number" ||
    field.includes("CommPct") ||
    field.includes("Price") ||
    field.includes("Commission")
  ) {
    return (
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
          {label}
          <RequiredBadge required={required} />
        </label>
        <input
          type="number"
          step={
            field.includes("Price") || field.includes("Commission")
              ? "0.01"
              : "1"
          }
          value={value}
          onChange={(e) => onChange?.(field, e.target.value)}
          onBlur={onBlur}
          readOnly={readOnly}
          className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary outline-none text-on-surface transition-colors"
        />
      </div>
    );
  }

  if (
    (field === "primaryRep" || field === "secondaryRep" || field === "tertiaryRep") &&
    repUsers &&
    repUsers.length > 0
  ) {
    const hasCustomLegacyValue =
      Boolean(value?.trim()) &&
      !repUsers.some((u) => u.name.toLowerCase().trim() === value.toLowerCase().trim());
    return (
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
          {label}
          <RequiredBadge required={required} />
        </label>
        <select
          value={value}
          onChange={(e) => onChange?.(field, e.target.value)}
          onBlur={onBlur}
          disabled={readOnly}
          className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary outline-none text-on-surface transition-colors"
        >
          <option value="">{t.common?.selectOption || "Seleccionar vendedor..."}</option>
          {hasCustomLegacyValue && (
            <option value={value}>{value} (registro previo)</option>
          )}
          {repUsers.map((u) => (
            <option key={u.id} value={u.name}>
              {u.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
        {label}
        <RequiredBadge required={required} />
      </label>
      <Input
        type={type === "tel" ? "tel" : "text"}
        value={value}
        onChange={(e) => {
          const val = (e.target as HTMLInputElement).value;
          onChange?.(field, type === "tel" ? formatPhoneNumber(val) : val);
        }}
        onBlur={onBlur}
        readOnly={readOnly}
      />
    </div>
  );
}

function ClientInfoPanel({
  editFields,
  onFieldChange,
  onSave,
  isReadOnly,
  visit,
  role,
}: {
  editFields?: Record<string, string>;
  onFieldChange?: (key: string, v: string) => void;
  onSave?: () => void;
  isReadOnly?: boolean;
  visit?: VisitDetails;
  role?: string;
}) {
  const { t } = useLocale();
  const isPartner = role === "PARTNER";
  if (isReadOnly && visit) {
    return (
      <Panel title={t.pipeline?.leadDetails?.panels?.clientInfo || "Información del Cliente"} icon={User}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ReadOnlyField label={t.pipeline?.leadDetails?.labels?.clientName || "Nombre"} value={visit.bill?.clientName || "-"} />
          {!isPartner && (
            <ReadOnlyField
              label={t.pipeline?.leadDetails?.labels?.email || "Correo"}
              value={visit.bill?.clientEmail || "-"}
            />
          )}
          {!isPartner && (
            <ReadOnlyField label={t.pipeline?.leadDetails?.labels?.phone || "Teléfono"} value={visit.bill?.phone || "-"} />
          )}
        </div>
      </Panel>
    );
  }
  return (
    <Panel title={t.pipeline?.leadDetails?.panels?.clientInfo || "Información del Cliente"} icon={User}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
            {t.pipeline?.leadDetails?.labels?.name || "Nombre"}
            <RequiredBadge required={true} />
          </label>
          <Input
            value={editFields?._billClientName || ""}
            onChange={(e) =>
              onFieldChange?.(
                "_billClientName",
                (e.target as HTMLInputElement).value,
              )
            }
            onBlur={onSave}
            placeholder={t.pipeline?.leadDetails?.placeholders?.clientName || "Nombre del cliente"}
          />
        </div>
        {!isPartner && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
              {t.pipeline?.leadDetails?.labels?.email || "Correo"}
              <RequiredBadge required={true} />
            </label>
            <Input
              type="email"
              value={editFields?._billClientEmail || ""}
              onChange={(e) =>
                onFieldChange?.(
                  "_billClientEmail",
                  (e.target as HTMLInputElement).value,
                )
              }
              onBlur={onSave}
              placeholder={t.pipeline?.leadDetails?.placeholders?.email || "Correo electrónico"}
            />
          </div>
        )}
        {!isPartner && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center flex-wrap gap-1">
              {t.pipeline?.leadDetails?.labels?.phone || "Teléfono"}
              <RequiredBadge required={true} />
            </label>
            <Input
              type="tel"
              value={editFields?._billPhone || ""}
              onChange={(e) =>
                onFieldChange?.(
                  "_billPhone",
                  formatPhoneNumber((e.target as HTMLInputElement).value),
                )
              }
              onBlur={onSave}
              placeholder={t.pipeline?.leadDetails?.placeholders?.phone || "Número de teléfono"}
            />
          </div>
        )}
      </div>
    </Panel>
  );
}

function DatosLeadPanel({
  visit,
  editFields,
  onFieldChange,
  onUpload,
  onRefresh,
  leadTags,
  notAvailTags,
  onAddTag,
  onRemoveTag,
  onBillFileUpload,
  onBillFileClear,
  role,
}: {
  visit: VisitDetails;
  editFields: Record<string, string>;
  onFieldChange: (key: string, v: string) => void;
  onUpload: (file: File) => Promise<string>;
  onRefresh: () => void;
  leadTags: { name: string; color: string }[];
  notAvailTags: { id: number; name: string; color: string }[];
  onAddTag: (tag: { name: string; color: string }) => void;
  onRemoveTag: (tagName: string) => void;
  onBillFileUpload?: (
    type: "imageUrl" | "additionalFileUrl" | "additionalFile2Url",
    file: File,
  ) => Promise<void>;
  onBillFileClear?: (slot: "first" | "second" | "bill") => Promise<void>;
  role?: string;
}) {
  const { t } = useLocale();
  const [saving, setSaving] = useState(false);
  const [editProjectTypes, setEditProjectTypes] = useState<
    { id: number; name: string }[]
  >([]);
  const [selectedPTIds, setSelectedPTIds] = useState<number[]>([]);
  const isTraineeLead = visit.setter?.role === "SETTER";
  const isReadOnly = role === "ADMIN" || visit.stage === "CANCELLED";

  let fallbackId1 = "";
  let fallbackId2 = "";
  if (visit.projectDetails?.idDocumentUrl) {
    try {
      const parsed = JSON.parse(String(visit.projectDetails.idDocumentUrl));
      if (Array.isArray(parsed)) {
        fallbackId1 = parsed[0] || "";
        fallbackId2 = parsed[1] || "";
      } else {
        fallbackId1 = String(visit.projectDetails.idDocumentUrl);
      }
    } catch {
      fallbackId1 = String(visit.projectDetails.idDocumentUrl);
    }
  }

  useEffect(() => {
    fetch("/api/project-types")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d))
          setEditProjectTypes(
            d
              .filter((pt: { name: string }) => pt.name !== "Campos Comunes")
              .sort((a, b) =>
                a.name === "Otros" ? 1 : b.name === "Otros" ? -1 : 0,
              ),
          );
      })
      .catch(() => {});
    setSelectedPTIds(visit.projects.map((p) => p.projectType.id));
  }, [visit.id]);

  const toggleProjectType = async (ptId: number) => {
    if (isReadOnly) return;
    const next = selectedPTIds.includes(ptId)
      ? selectedPTIds.filter((id) => id !== ptId)
      : [...selectedPTIds, ptId];
    setSelectedPTIds(next);
    try {
      const res = await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectTypeIds: next }),
      });
      if (res.ok) onRefresh();
    } catch {
      /* */
    }
  };

  const handleSaveAll = async () => {
    if (!visit || isReadOnly) return;
    setSaving(true);
    try {
      const billData: Record<string, string | null> = {
        phone: editFields._billPhone?.trim() || visit.bill?.phone || "",
        clientName:
          editFields._billClientName?.trim() || visit.bill?.clientName || null,
        clientEmail:
          editFields._billClientEmail?.trim() ||
          visit.bill?.clientEmail ||
          null,
        imageUrl: visit.bill?.imageUrl || null,
        notes: editFields._billNotes?.trim() || visit.bill?.notes || null,
        additionalFileUrl: visit.bill?.additionalFileUrl || null,
        additionalFileName: visit.bill?.additionalFileName || null,
      };

      await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bill: { upsert: { create: billData, update: billData } },
        }),
      });

      if (editFields._billNotes !== undefined) {
        const fetchRes = await fetch(`/api/visits/${visit.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            legacyNotes: editFields._billNotes?.trim() || null,
          }),
        });
        if (!fetchRes.ok) throw new Error("Error al guardar notas");
      }

      toast.success(t.pipeline?.leadDetails?.toasts?.dataSaved || "Datos guardados");
      onRefresh();
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.saveError || "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <ClientInfoPanel
        editFields={editFields}
        onFieldChange={onFieldChange}
        isReadOnly={isReadOnly}
        visit={visit}
        role={role}
      />

      <Panel title={t.pipeline?.leadDetails?.panels?.documents || "Documentos"} icon={FileText}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <IdUploadField
            label={t.pipeline?.leadDetails?.labels?.clientId || "ID del Cliente"}
            files={[
              {
                url: visit.bill?.additionalFileUrl || fallbackId1,
                name: visit.bill?.additionalFileName,
              },
              {
                url: visit.bill?.additionalFile2Url || fallbackId2,
                name: visit.bill?.additionalFile2Name,
              },
            ]}
            onUpload={async (slot, file) => {
              if (isReadOnly) return;
              if (!onBillFileUpload) return;
              await onBillFileUpload(
                slot === "first" ? "additionalFileUrl" : "additionalFile2Url",
                file,
              );
            }}
            onClear={async (slot) => {
              if (isReadOnly) return;
              if (!onBillFileClear) return;
              await onBillFileClear(slot);
            }}
            readOnly={isReadOnly}
          />
          <UploadField
            label={t.pipeline?.leadDetails?.labels?.powerBill || "Recibo de Luz"}
            preview={visit.bill?.imageUrl || ""}
            onChange={async (e) => {
              if (isReadOnly) return;
              const f = e.target.files?.[0];
              if (f && onBillFileUpload) await onBillFileUpload("imageUrl", f);
            }}
            onClear={() => {
              if (!isReadOnly) onBillFileClear?.("bill");
            }}
            readOnly={isReadOnly}
          />
        </div>
      </Panel>

      <Panel title={t.pipeline?.leadDetails?.panels?.projectTypes || "Tipos de Proyecto"} icon={Package}>
        <div className="flex flex-wrap gap-2">
          {editProjectTypes.map((pt) => {
            const isSelected = selectedPTIds.includes(pt.id);
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => (isReadOnly ? null : toggleProjectType(pt.id))}
                disabled={isReadOnly}
                className={`px-4 py-2 rounded-full border text-sm font-medium transition-all ${
                  isSelected
                    ? "bg-primary/10 border-primary text-primary"
                    : "bg-surface-container lowest border-outline-variant text-on-surface-variant hover:border-primary/30"
                } ${isReadOnly ? "opacity-75 cursor-not-allowed" : ""}`}
              >
                {isSelected && <CheckCircle className="w-3 h-3 inline mr-1" />}
                {pt.name}
              </button>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function HoaPanel({
  pd,
  editFields = {},
  onFieldChange,
  onSave,
  onFileFieldUpload,
  onFileFieldRemove,
  readOnly,
}: {
  pd: Record<string, unknown>;
  editFields?: Record<string, string>;
  onFieldChange: (key: string, v: string) => void;
  onSave: () => void;
  onFileFieldUpload: (fieldName: string, file: File | File[]) => void;
  onFileFieldRemove?: (fieldName: string, url: string) => void;
  readOnly: boolean;
}) {
  const { t } = useLocale();
  const hoaInfoVal =
    editFields["hoaInfo"] !== undefined
      ? editFields["hoaInfo"]
      : pd["hoaInfo"]
        ? String(pd["hoaInfo"])
        : "";

  return (
    <Panel title={t.pipeline?.hoaInfo || "Información HOA"} icon={Home}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <FieldRow
          label={t.pipeline?.hoaInfo || "Información HOA"}
          value={hoaInfoVal}
          field="hoaInfo"
          type="text"
          onChange={(_, v) => onFieldChange("hoaInfo", v)}
          onBlur={onSave}
          readOnly={readOnly}
          required={false}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((num) => {
          const key = `hoaImage${num}Url`;
          return (
            <FieldRow
              key={key}
              label={`${t.pipeline?.hoaImage || "Imagen HOA"} ${num}`}
              value=""
              field={key}
              type="file"
              readOnly={readOnly}
              isFile={true}
              onFileUpload={onFileFieldUpload}
              onFileRemove={onFileFieldRemove}
              fileUrl={pd[key] ? String(pd[key]) : undefined}
              required={false}
            />
          );
        })}
      </div>
    </Panel>
  );
}

function DatosProjectFieldsPanel({
  visit,
  editFields,
  onFieldChange,
  onSave,
  saving,
  fieldMetas,
  fieldMetasByProject,
  selectedProjectNames,
  onFileFieldUpload,
  onFileFieldRemove,
  onUpload,
  onRefresh,
  showBillSection,
  leadTags,
  notAvailTags,
  onAddTag,
  onRemoveTag,
  onBillFileUpload,
  onBillFileClear,
  role,
  repUsers,
}: {
  visit: VisitDetails;
  editFields: Record<string, string>;
  onFieldChange: (key: string, v: string) => void;
  onSave: () => void;
  saving: boolean;
  fieldMetas: FieldMeta[];
  fieldMetasByProject: {
    projectTypeName: string;
    projectTypeId: number;
    fields: FieldMeta[];
  }[];
  selectedProjectNames: string[];
  onFileFieldUpload: (fieldName: string, file: File | File[]) => void;
  onFileFieldRemove?: (fieldName: string, url: string) => void;
  onUpload: (file: File) => Promise<string>;
  onRefresh: () => void;
  showBillSection?: boolean;
  leadTags: { name: string; color: string }[];
  notAvailTags: { id: number; name: string; color: string }[];
  onAddTag: (tag: { name: string; color: string }) => void;
  onRemoveTag: (tagName: string) => void;
  onBillFileUpload?: (
    type: "imageUrl" | "additionalFileUrl" | "additionalFile2Url",
    file: File,
  ) => Promise<void>;
  onBillFileClear?: (slot: "first" | "second" | "bill") => Promise<void>;
  role?: string;
  repUsers?: { id: number; name: string; role: string }[];
}) {
  const { t } = useLocale();
  const i18nFieldLabels = t.pipeline?.leadDetails?.fieldLabels as Record<string, string> | undefined;
  const pd = visit.projectDetails || {};
  const nonCommonFields = fieldMetas.filter(
    (m) => !COMMON_FIELDS.includes(m.fieldName),
  );

  const [allProjectTypes, setAllProjectTypes] = useState<
    { id: number; name: string }[]
  >([]);
  const [selectedProjectTypeIds, setSelectedProjectTypeIds] = useState<
    number[]
  >([]);
  const [projectTypesSaving, setProjectTypesSaving] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(
    new Set(),
  );

  useEffect(() => {
    const fetchAllProjectTypes = async () => {
      try {
        const res = await fetch("/api/project-types");
        const data = await res.json();
        if (Array.isArray(data)) setAllProjectTypes(data);
      } catch {
        /* */
      }
    };
    fetchAllProjectTypes();
    setSelectedProjectTypeIds(visit.projects.map((p) => p.projectType.id));
  }, [visit.id, visit.projects]);

  const toggleProjectType = async (ptId: number) => {
    let next: number[];
    if (selectedProjectTypeIds.includes(ptId)) {
      next = selectedProjectTypeIds.filter((id) => id !== ptId);
    } else {
      next = [...selectedProjectTypeIds, ptId];
    }
    setSelectedProjectTypeIds(next);
    setProjectTypesSaving(true);
    try {
      const res = await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectTypeIds: next }),
      });
      if (res.ok) onRefresh();
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.updateProjectTypesError || "Error al actualizar tipos de proyecto");
      setSelectedProjectTypeIds(visit.projects.map((p) => p.projectType.id));
    } finally {
      setProjectTypesSaving(false);
    }
  };

  const toggleExpandProject = (ptId: number) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(ptId)) next.delete(ptId);
      else next.add(ptId);
      return next;
    });
  };

  const getValue = (key: string): string => {
    if (editFields[key] !== undefined) return editFields[key];
    const val = pd[key];
    if (val === undefined || val === null) return "";
    if (
      (key === "closingDate" || key === "siteSurveyDate") &&
      typeof val === "string"
    )
      return val.split("T")[0];
    return String(val);
  };

  const getType = (key: string): string => {
    if (FIELD_TYPES[key]) return FIELD_TYPES[key];
    const meta = fieldMetas.find((m) => m.fieldName === key);
    return meta?.fieldType === "DATE" ? "date" : "text";
  };

  const isFieldFile = (key: string): boolean => {
    const meta = fieldMetas.find((m) => m.fieldName === key);
    return (
      meta?.fieldType === "file" ||
      meta?.fieldType === "photos" ||
      isFileFieldKey(key)
    );
  };

  const isPartner = role === "PARTNER";
  const commonFieldsFiltered = COMMON_FIELDS.filter((key) => {
    if (!isPartner) return true;
    return !isFieldHiddenForPartner(key, fieldLabel(key, i18nFieldLabels));
  });

  const isTraineeLeadGeneral = visit.setter?.role === "SETTER";

  return (
    <div className="space-y-6">
      {showBillSection && (
        <DatosLeadPanel
          visit={visit}
          editFields={editFields}
          onFieldChange={onFieldChange}
          onUpload={onUpload}
          onRefresh={onRefresh}
          leadTags={leadTags}
          notAvailTags={notAvailTags}
          onAddTag={onAddTag}
          onRemoveTag={onRemoveTag}
          onBillFileUpload={onBillFileUpload}
          onBillFileClear={onBillFileClear}
          role={role}
        />
      )}

      {commonFieldsFiltered.length > 0 && (
        <Panel title={t.pipeline?.leadDetails?.panels?.generalFields || "Campos Generales"} icon={Pencil}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {commonFieldsFiltered.map((key) => (
              <FieldRow
                key={key}
                label={fieldLabel(key, i18nFieldLabels)}
                value={getValue(key)}
                field={key}
                type={getType(key)}
                onChange={(_, v) => onFieldChange(key, v)}
                onBlur={onSave}
                readOnly={role === "ADMIN" || isPartner}
                isFile={isFieldFile(key)}
                onFileUpload={onFileFieldUpload}
                onFileRemove={onFileFieldRemove}
                fileUrl={pd[key] ? String(pd[key]) : undefined}
                required={
                  OPTIONAL_FIELDS.includes(key)
                    ? false
                    : REQUIRED_COMMON_FIELDS.has(key)
                      ? true
                      : false
                }
                repUsers={repUsers}
              />
            ))}
          </div>
        </Panel>
      )}

      <HoaPanel
        pd={pd}
        editFields={editFields}
        onFieldChange={onFieldChange}
        onSave={onSave}
        onFileFieldUpload={onFileFieldUpload}
        onFileFieldRemove={onFileFieldRemove}
        readOnly={role === "ADMIN" || isPartner}
      />

      {fieldMetasByProject.length > 0 &&
        fieldMetasByProject.map((project) => {
          const isExpanded = expandedProjects.has(project.projectTypeId);
          const projectFields = project.fields
            .filter((m) => !COMMON_FIELDS.includes(m.fieldName))
            .filter(
              (m) =>
                !isPartner ||
                !isFieldHiddenForPartner(m.fieldName, m.fieldLabel),
            );

          const isPanelSolar = project.projectTypeName
            .toLowerCase()
            .includes("panel solar");
          const isSetter = role === "SETTER" || role === "SETTER_JR";
          const isTraineeLead = visit.setter?.role === "SETTER";
          const isProjectReadOnly =
            role === "ADMIN" || isPartner || (isSetter && isPanelSolar);

          return (
            <div key={project.projectTypeId} className="glass-panel rounded-xl">
              <button
                onClick={() => toggleExpandProject(project.projectTypeId)}
                className="w-full p-6 flex items-center justify-between text-left"
              >
                <h3 className="font-semibold text-lg flex items-center gap-2 text-on-surface">
                  <Package className="w-5 h-5 text-primary" />
                  {project.projectTypeName}
                </h3>
                <ChevronDown
                  className={`w-5 h-5 text-on-surface-variant transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                />
              </button>
              {isExpanded && (
                <div className="px-6 pb-6">
                  {projectFields.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {projectFields.map((meta) => (
                        <FieldRow
                          key={meta.fieldName}
                          label={meta.fieldLabel || meta.fieldName}
                          value={getValue(meta.fieldName)}
                          field={meta.fieldName}
                          type={meta.fieldType || "text"}
                          onChange={(_, v) => onFieldChange(meta.fieldName, v)}
                          onBlur={onSave}
                          isFile={
                            meta.fieldType === "file" ||
                            meta.fieldType === "photos"
                          }
                          readOnly={isProjectReadOnly}
                          onFileUpload={onFileFieldUpload}
                          onFileRemove={onFileFieldRemove}
                          fileUrl={
                            pd[meta.fieldName]
                              ? String(pd[meta.fieldName])
                              : undefined
                          }
                          required={
                            meta.isRequired === false
                              ? false
                              : meta.isRequired === true
                                ? true
                                : undefined
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-on-surface-variant">
                      {t.pipeline?.leadDetails?.labels?.noFieldsForProject || "Sin campos específicos para este proyecto"}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}

function DatosProjectPanel({
  visit,
  editFields,
  onFieldChange,
  onSave,
  saving,
  fieldMetas,
  fieldMetasByProject,
  selectedProjectNames,
  progress,
  role,
  onRequestClose,
  onCloseProject,
  onCancelProject,
  onFileFieldUpload,
  onFileFieldRemove,
  onReturnLead,
  closeRequested,
  isPartnerView,
  onBillFileUpload,
  onBillFileClear,
  repUsers,
}: {
  visit: VisitDetails;
  editFields: Record<string, string>;
  onFieldChange: (key: string, v: string) => void;
  onSave: () => void;
  saving: boolean;
  fieldMetas: FieldMeta[];
  fieldMetasByProject: {
    projectTypeName: string;
    projectTypeId: number;
    fields: FieldMeta[];
  }[];
  selectedProjectNames: string[];
  progress: number;
  role: string;
  onRequestClose: () => void;
  onCloseProject: () => void;
  onCancelProject: () => void;
  onFileFieldUpload: (fieldName: string, file: File | File[]) => void;
  onFileFieldRemove?: (fieldName: string, url: string) => void;
  onReturnLead?: () => void;
  closeRequested?: boolean;
  isPartnerView?: boolean;
  onBillFileUpload?: (
    type: "imageUrl" | "additionalFileUrl" | "additionalFile2Url",
    file: File,
  ) => Promise<void>;
  onBillFileClear?: (slot: "first" | "second" | "bill") => Promise<void>;
  repUsers?: { id: number; name: string; role: string }[];
}) {
  const { t } = useLocale();
  const i18nFieldLabels = t.pipeline?.leadDetails?.fieldLabels as Record<string, string> | undefined;
  const pd = visit.projectDetails || {};
  const hasPanelSolar = selectedProjectNames.some((name) =>
    name.toLowerCase().includes("panel solar"),
  );

  let fallbackId1 = "";
  let fallbackId2 = "";
  if (pd.idDocumentUrl) {
    try {
      const parsed = JSON.parse(String(pd.idDocumentUrl));
      if (Array.isArray(parsed)) {
        fallbackId1 = parsed[0] || "";
        fallbackId2 = parsed[1] || "";
      } else {
        fallbackId1 = String(pd.idDocumentUrl);
      }
    } catch {
      fallbackId1 = String(pd.idDocumentUrl);
    }
  }

  const nonCommonFields = fieldMetas.filter(
    (m) => !COMMON_FIELDS.includes(m.fieldName),
  );

  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(
    new Set(),
  );
  const { data: session } = useSession();

  const toggleExpandProject = (ptId: number) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(ptId)) next.delete(ptId);
      else next.add(ptId);
      return next;
    });
  };

  const getValue = (key: string): string => {
    if (editFields[key] !== undefined) return editFields[key];
    const val = pd[key];
    if (val === undefined || val === null) return "";
    if (
      (key === "closingDate" || key === "siteSurveyDate") &&
      typeof val === "string"
    )
      return val.split("T")[0];
    return String(val);
  };

  const getType = (key: string): string => {
    if (FIELD_TYPES[key]) return FIELD_TYPES[key];
    const meta = fieldMetas.find(
      (m: { fieldName: string }) => m.fieldName === key,
    );
    return meta?.fieldType || "text";
  };

  const isFieldFile = (key: string): boolean => {
    const meta = fieldMetas.find((m) => m.fieldName === key);
    return (
      meta?.fieldType === "file" ||
      meta?.fieldType === "photos" ||
      isFileFieldKey(key)
    );
  };

  const isAdmin = role === "ADMIN";
  const isTraineeLeadGeneral = visit.setter?.role === "SETTER";

  const canRequestClose =
    role === "SETTER" || role === "SETTER_JR" || role === "CLOSER";

  const visibleProjects =
    role === "PARTNER"
      ? fieldMetasByProject.filter((project) => {
          const vp = visit.projects?.find(
            (p) => p.projectType.id === project.projectTypeId,
          );
          return (
            vp?.partnerId &&
            session?.user?.id &&
            vp.partnerId === parseInt(session.user.id)
          );
        })
      : fieldMetasByProject;

  return (
    <div className="space-y-6">
      <Panel
        title={t.pipeline?.leadDetails?.panels?.projectProgress || "Progreso del Proyecto"}
        icon={BadgeCheck}
        className="sticky top-4 z-10 shadow-lg border-2 border-primary/20 backdrop-blur-xl bg-surface/80"
      >
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-on-surface-variant">{t.pipeline?.leadDetails?.labels?.completeness || "Completitud"}</span>
            <span className="font-bold text-on-surface">{progress}%</span>
          </div>
          <div className="w-full h-3 bg-surface-container-highest rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                progress === 100
                  ? "bg-primary"
                  : progress >= 50
                    ? "bg-secondary"
                    : "bg-tertiary"
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          {role !== "PARTNER" && (() => {
            const liveFin = computeVisitFinancials({
              projects: visit.projects,
              projectDetails: { ...pd, ...editFields },
            });
            if (liveFin.byProjectType.length === 0 && liveFin.totalSale <= 0) return null;
            const fmt = (n: number) =>
              new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
                maximumFractionDigits: 0,
              }).format(n);
            return (
              <div className="pt-2 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {liveFin.byProjectType.map((item) => (
                    <span
                      key={item.projectTypeId}
                      className={`px-2 py-0.5 rounded-full font-medium ${
                        item.sale > 0
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      }`}
                    >
                      {item.projectTypeName}: {item.sale > 0 ? fmt(item.sale) : "Sin precio"}
                    </span>
                  ))}
                </div>
                <span className="font-bold text-on-surface">
                  Total Venta: {fmt(liveFin.totalSale)}
                </span>
              </div>
            );
          })()}
        </div>
        {progress === 100 && (
          <div className="mt-4 flex gap-3 flex-wrap items-center">
            {canRequestClose &&
              (closeRequested ? (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span className="text-sm font-semibold">
                    {t.pipeline?.leadDetails?.labels?.closeRequested || "Cierre Solicitado"}
                  </span>
                </div>
              ) : (
                <Button onClick={onRequestClose} variant="outline">
                  <BadgeCheck className="w-4 h-4" />
                  {t.pipeline?.leadDetails?.labels?.requestClose || "Solicitar Cierre"}
                </Button>
              ))}
            {isAdmin && closeRequested && (
              <>
                <Button onClick={onCloseProject}>
                  <CheckCircle className="w-4 h-4" />
                  {t.pipeline?.leadDetails?.labels?.closeProject || "Cerrar Proyecto"}
                </Button>
                <Button
                  onClick={onReturnLead}
                  className="bg-orange-500 hover:bg-orange-600 text-white"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.pipeline?.leadDetails?.labels?.returnProject || "Devolver Proyecto"}
                </Button>
              </>
            )}
          </div>
        )}
      </Panel>

      <ClientInfoPanel
        editFields={editFields}
        onFieldChange={onFieldChange}
        onSave={onSave}
        isReadOnly={closeRequested || role === "ADMIN"}
        visit={visit}
        role={role}
      />

      <Panel title={t.pipeline?.leadDetails?.panels?.documents || "Documentos"} icon={FileText}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <IdUploadField
            label={t.pipeline?.leadDetails?.labels?.clientId || "ID del Cliente"}
            files={[
              {
                url: visit.bill?.additionalFileUrl || fallbackId1,
                name: visit.bill?.additionalFileName,
              },
              {
                url: visit.bill?.additionalFile2Url || fallbackId2,
                name: visit.bill?.additionalFile2Name,
              },
            ]}
            onUpload={async (slot, file) => {
              if (closeRequested || role === "ADMIN") return;
              if (!onBillFileUpload) return;
              await onBillFileUpload(
                slot === "first" ? "additionalFileUrl" : "additionalFile2Url",
                file,
              );
            }}
            onClear={async (slot) => {
              if (closeRequested || role === "ADMIN") return;
              if (!onBillFileClear) return;
              await onBillFileClear(slot);
            }}
            readOnly={closeRequested || role === "ADMIN"}
          />
          <FieldRow
            label={t.pipeline?.leadDetails?.labels?.powerBill || "Recibo de Luz"}
            value={getValue("electricBillUrl")}
            field="electricBillUrl"
            isFile
            required={hasPanelSolar}
            onFileUpload={onFileFieldUpload}
            onFileRemove={onFileFieldRemove}
            fileUrl={
              pd["electricBillUrl"] ? String(pd["electricBillUrl"]) : undefined
            }
            readOnly={closeRequested || role === "ADMIN"}
          />
        </div>
      </Panel>

      <Panel title={t.pipeline?.leadDetails?.panels?.generalFields || "Campos Generales"} icon={Pencil}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {COMMON_FIELDS.map((key) => (
            <FieldRow
              key={key}
              label={fieldLabel(key, i18nFieldLabels)}
              value={getValue(key)}
              field={key}
              type={getType(key)}
              onChange={(_, v) => onFieldChange(key, v)}
              onBlur={onSave}
              readOnly={closeRequested || role === "ADMIN"}
              isFile={isFieldFile(key)}
              onFileUpload={onFileFieldUpload}
              onFileRemove={onFileFieldRemove}
              fileUrl={pd[key] ? String(pd[key]) : undefined}
              required={
                OPTIONAL_FIELDS.includes(key)
                  ? false
                  : REQUIRED_COMMON_FIELDS.has(key)
                    ? true
                    : false
              }
              repUsers={repUsers}
            />
          ))}
        </div>
      </Panel>

      <HoaPanel
        pd={pd}
        editFields={editFields}
        onFieldChange={onFieldChange}
        onSave={onSave}
        onFileFieldUpload={onFileFieldUpload}
        onFileFieldRemove={onFileFieldRemove}
        readOnly={closeRequested || role === "ADMIN"}
      />

      {visibleProjects.length > 0 &&
        visibleProjects.map((project) => {
          const isExpanded = expandedProjects.has(project.projectTypeId);
          const projectFields = project.fields.filter(
            (m) => !COMMON_FIELDS.includes(m.fieldName),
          );

          const isPanelSolar = project.projectTypeName
            .toLowerCase()
            .includes("panel solar");
          const isSetter = role === "SETTER" || role === "SETTER_JR";
          const isTraineeLead = visit.setter?.role === "SETTER";
          const isProjectReadOnly =
            role === "ADMIN" || closeRequested || (isSetter && isPanelSolar);

          return (
            <div key={project.projectTypeId} className="glass-panel rounded-xl">
              <button
                onClick={() => toggleExpandProject(project.projectTypeId)}
                className="w-full p-6 flex items-center justify-between text-left"
              >
                <h3 className="font-semibold text-lg flex items-center gap-2 text-on-surface">
                  <Package className="w-5 h-5 text-primary shrink-0" />
                  {project.projectTypeName}
                </h3>
                <ChevronDown
                  className={`w-5 h-5 text-on-surface-variant transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                />
              </button>
              {isExpanded && (
                <div className="px-6 pb-6">
                  {projectFields.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {projectFields.map((meta) => (
                        <FieldRow
                          key={meta.fieldName}
                          label={meta.fieldLabel}
                          value={getValue(meta.fieldName)}
                          field={meta.fieldName}
                          type={meta.fieldType}
                          onChange={(_, v) => onFieldChange(meta.fieldName, v)}
                          onBlur={onSave}
                          readOnly={isProjectReadOnly}
                          isFile={
                            meta.fieldType === "file" ||
                            meta.fieldType === "photos"
                          }
                          onFileUpload={onFileFieldUpload}
                          onFileRemove={onFileFieldRemove}
                          fileUrl={
                            pd[meta.fieldName]
                              ? String(pd[meta.fieldName])
                              : undefined
                          }
                          required={
                            meta.isRequired === false
                              ? false
                              : meta.isRequired === true
                                ? true
                                : undefined
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-on-surface-variant">
                      {t.pipeline?.leadDetails?.labels?.noFieldsForProject || "Sin campos específicos para este proyecto"}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}

function DatosClosedPanel({
  visit,
  fieldMetas,
  fieldMetasByProject,
  selectedProjectNames,
  postCloseTags,
  onToggleTag,
  tagSaving,
  isAdmin,
  role,
  onRefresh,
}: {
  visit: VisitDetails;
  fieldMetas: FieldMeta[];
  fieldMetasByProject: {
    projectTypeName: string;
    projectTypeId: number;
    fields: FieldMeta[];
  }[];
  selectedProjectNames: string[];
  postCloseTags: string;
  onToggleTag: (tag: string) => void;
  tagSaving: boolean;
  isAdmin: boolean;
  role?: string;
  onRefresh?: () => void;
}) {
  const { t } = useLocale();
  const i18nFieldLabels = t.pipeline?.leadDetails?.fieldLabels as Record<string, string> | undefined;
  const pd = visit.projectDetails || {};

  const nonCommonFields = fieldMetas.filter(
    (m) => !COMMON_FIELDS.includes(m.fieldName),
  );
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(
    new Set(),
  );
  const [partners, setPartners] = useState<{ id: number; name: string }[]>([]);
  const [partnerSaving, setPartnerSaving] = useState<number | null>(null);
  const { data: session } = useSession();

  useEffect(() => {
    if (isAdmin) {
      fetch("/api/users/transferable?all=true")
        .then((r) => r.json())
        .then((users) => {
          if (Array.isArray(users)) {
            setPartners(
              users.filter((u: { role: string }) => u.role === "PARTNER"),
            );
          }
        })
        .catch(() => {});
    }
  }, [isAdmin]);

  const handleAssignPartner = async (
    projectTypeId: number,
    partnerId: number | null,
  ) => {
    setPartnerSaving(projectTypeId);
    try {
      await fetch(`/api/visits/${visit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectPartners: [{ projectTypeId, partnerId }],
        }),
      });
      onRefresh?.();
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.assignPartnerError || "Error al asignar partner");
    } finally {
      setPartnerSaving(null);
    }
  };

  const visibleProjects =
    role === "PARTNER"
      ? fieldMetasByProject.filter((project) => {
          const vp = visit.projects?.find(
            (p) => p.projectType.id === project.projectTypeId,
          );
          return (
            vp?.partnerId &&
            session?.user?.id &&
            vp.partnerId === parseInt(session.user.id)
          );
        })
      : fieldMetasByProject;

  const toggleExpandProject = (ptId: number) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(ptId)) next.delete(ptId);
      else next.add(ptId);
      return next;
    });
  };

  let closedId1 = "";
  let closedId2 = "";
  if (pd.idDocumentUrl) {
    try {
      const parsed = JSON.parse(String(pd.idDocumentUrl));
      if (Array.isArray(parsed)) {
        closedId1 = parsed[0] || "";
        closedId2 = parsed[1] || "";
      } else {
        closedId1 = String(pd.idDocumentUrl);
      }
    } catch {
      closedId1 = String(pd.idDocumentUrl);
    }
  }
  const closedElectricBill = pd.electricBillUrl
    ? String(pd.electricBillUrl)
    : visit.bill?.imageUrl || "";

  return (
    <div className="space-y-6">
      {role !== "PARTNER" && (() => {
        const closedFin = computeVisitFinancials({
          projects: visit.projects,
          projectDetails: pd,
        });
        if (closedFin.totalSale <= 0 && closedFin.byProjectType.length === 0) return null;
        const fmt = (n: number) =>
          new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0,
          }).format(n);
        return (
          <div className="glass-panel p-4 rounded-xl border-l-4 border-l-emerald-500 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Resumen Financiero del Cierre
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {closedFin.byProjectType.map((item) => (
                  <span
                    key={item.projectTypeId}
                    className="px-2.5 py-0.5 rounded-full bg-surface-container-low text-xs font-medium text-on-surface"
                  >
                    {item.projectTypeName}: {fmt(item.sale)}
                  </span>
                ))}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-on-surface-variant">Total Vendido</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {fmt(closedFin.totalSale)}
              </p>
            </div>
          </div>
        );
      })()}
      <ClientInfoPanel isReadOnly visit={visit} role={role} />

      <Panel title={t.pipeline?.leadDetails?.panels?.documents || "Documentos"} icon={FileText}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <IdUploadField
            label={t.pipeline?.leadDetails?.labels?.clientId || "ID del Cliente"}
            files={[
              {
                url: visit.bill?.additionalFileUrl || closedId1,
                name: visit.bill?.additionalFileName,
              },
              {
                url: visit.bill?.additionalFile2Url || closedId2,
                name: visit.bill?.additionalFile2Name,
              },
            ]}
            onUpload={() => {}}
            onClear={() => {}}
            readOnly={true}
          />
          <UploadField
            label={t.pipeline?.leadDetails?.labels?.powerBill || "Recibo de Luz"}
            preview={closedElectricBill}
            onChange={() => {}}
            onClear={() => {}}
            readOnly={true}
          />
        </div>
      </Panel>
      <Panel title={t.pipeline?.leadDetails?.panels?.postClosureState || "Estado Post-Cierre"} icon={BadgeCheck}>
        <div className="flex flex-wrap gap-2">
          {POST_CLOSURE_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => onToggleTag(tag)}
              disabled={tagSaving || !isAdmin}
              className={`px-4 py-2 rounded-full border text-sm font-medium transition-all ${
                postCloseTags === tag
                  ? "bg-primary/10 border-primary text-primary"
                  : "bg-surface-container-low border-outline-variant text-on-surface-variant hover:border-primary/30"
              } ${!isAdmin ? "cursor-not-allowed opacity-70" : ""}`}
            >
              {postCloseTags === tag && (
                <CheckCircle className="w-3 h-3 inline mr-1" />
              )}
              {(() => {
                const key = {
                  "En permisos": "enPermisos",
                  "Permisos aprobados": "permisosAprobados",
                  Instalado: "instalado",
                  PTO: "pto",
                  Finalizado: "finalizado",
                }[tag] as keyof typeof t.pipeline.postClosureTags;
                return t.pipeline?.postClosureTags?.[key] || tag;
              })()}
            </button>
          ))}
        </div>
        {postCloseTags && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
              {(() => {
                const key = {
                  "En permisos": "enPermisos",
                  "Permisos aprobados": "permisosAprobados",
                  Instalado: "instalado",
                  PTO: "pto",
                  Finalizado: "finalizado",
                }[postCloseTags] as keyof typeof t.pipeline.postClosureTags;
                return key
                  ? t.pipeline?.postClosureTags?.[key] || postCloseTags
                  : postCloseTags;
              })()}
            </span>
          </div>
        )}
      </Panel>

      <Panel title={t.pipeline?.leadDetails?.panels?.generalFields || "Campos Generales"} icon={Pencil}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {COMMON_FIELDS.filter(
            (key) =>
              role !== "PARTNER" ||
              !isFieldHiddenForPartner(key, fieldLabel(key, i18nFieldLabels)),
          ).map((key) => (
            <ReadOnlyField
              key={key}
              label={fieldLabel(key, i18nFieldLabels)}
              value={
                pd[key] !== undefined && pd[key] !== null && pd[key] !== ""
                  ? key === "closingDate"
                    ? new Date(String(pd[key])).toLocaleDateString()
                    : String(pd[key])
                  : "-"
              }
            />
          ))}
        </div>
      </Panel>

      <HoaPanel
        pd={pd}
        onFieldChange={() => {}}
        onSave={() => {}}
        onFileFieldUpload={() => {}}
        readOnly={true}
      />

      <Panel
        title={t.pipeline?.projectSummary || "Resumen del Proyecto"}
        icon={User}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ReadOnlyField
            label={t.pipeline?.fields?.name || "Nombre"}
            value={String(pd.clientName || visit.bill?.clientName || "-")}
          />
          {role !== "PARTNER" && (
            <ReadOnlyField
              label={t.pipeline?.fields?.email || "Email"}
              value={String(pd.clientEmail || visit.bill?.clientEmail || "-")}
            />
          )}
          <ReadOnlyField
            label={t.pipeline?.fields?.address || "Dirección"}
            value={String(pd.address || visit.parcel.address)}
          />
        </div>
      </Panel>

      {visibleProjects.length > 0 &&
        visibleProjects.map((project) => {
          const isExpanded = expandedProjects.has(project.projectTypeId);
          const projectFields = project.fields
            .filter((m) => !COMMON_FIELDS.includes(m.fieldName))
            .filter(
              (m) =>
                role !== "PARTNER" ||
                !isFieldHiddenForPartner(m.fieldName, m.fieldLabel),
            )
            .filter(
              (meta) =>
                pd[meta.fieldName] !== undefined &&
                pd[meta.fieldName] !== null &&
                pd[meta.fieldName] !== "",
            );
          return (
            <div key={project.projectTypeId} className="glass-panel rounded-xl">
              <button
                onClick={() => toggleExpandProject(project.projectTypeId)}
                className="w-full p-6 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <h3 className="font-semibold text-lg flex items-center gap-2 text-on-surface">
                    <Package className="w-5 h-5 text-primary shrink-0" />
                    {t.pipeline?.projectTypes?.[
                      project.projectTypeName as keyof typeof t.pipeline.projectTypes
                    ] || project.projectTypeName}
                  </h3>
                  {isAdmin && (
                    <select
                      value={String(
                        visit.projects?.find(
                          (p) => p.projectType.id === project.projectTypeId,
                        )?.partnerId ?? "",
                      )}
                      onChange={(e) =>
                        handleAssignPartner(
                          project.projectTypeId,
                          e.target.value ? parseInt(e.target.value) : null,
                        )
                      }
                      className="h-8 px-3 rounded-full text-xs font-bold tracking-wider cursor-pointer outline-none transition-colors min-w-[120px]"
                      style={{
                        backgroundColor: "#f4822120",
                        color: "#f48221",
                        border: "1px solid #f4822140",
                      }}
                      disabled={partnerSaving === project.projectTypeId}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <option
                        value=""
                        className="text-on-surface bg-surface-container-high"
                      >
                        {t.pipeline?.leadDetails?.labels?.noPartner || "Sin partner"}
                      </option>
                      {partners.map((p) => (
                        <option
                          key={p.id}
                          value={p.id}
                          className="text-on-surface bg-surface-container-high"
                        >
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-on-surface-variant transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                />
              </button>
              {isExpanded && (
                <div className="px-6 pb-6">
                  {projectFields.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {projectFields.map((meta) => (
                        <ReadOnlyField
                          key={meta.fieldName}
                          label={meta.fieldLabel || meta.fieldName}
                          value={
                            meta.fieldType === "file" ||
                            meta.fieldType === "photos"
                              ? ""
                              : String(pd[meta.fieldName])
                          }
                          linkUrl={
                            meta.fieldType === "file" ||
                            meta.fieldType === "photos"
                              ? String(pd[meta.fieldName])
                              : undefined
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-on-surface-variant">
                      {t.pipeline?.leadDetails?.labels?.noFieldsForProject || "Sin campos específicos para este proyecto"}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}

      {role !== "PARTNER" && visit.bill?.notes && (
        <Panel title={t.pipeline?.leadDetails?.panels?.notes || "Notas"} icon={Pencil}>
          <p className="text-sm text-on-surface whitespace-pre-wrap">
            {visit.bill.notes}
          </p>
        </Panel>
      )}
    </div>
  );
}

function DatosCancelledPanel({
  visit,
  isAdmin,
  onUncancel,
  onDelete,
}: {
  visit: VisitDetails;
  isAdmin: boolean;
  onUncancel: () => void;
  onDelete: () => void;
}) {
  const { t } = useLocale();
  return (
    <div className="space-y-6">
      <ClientInfoPanel isReadOnly visit={visit} />
      <div className="glass-panel rounded-xl p-6 border border-error/30 bg-error/5">
        <div className="flex items-center gap-3 mb-4">
          <ShieldAlert className="w-6 h-6 text-error" />
          <h3 className="text-lg font-bold text-error">{t.pipeline?.leadDetails?.labels?.projectCancelledTitle || "Proyecto Cancelado"}</h3>
        </div>
        <div className="space-y-3">
          <ReadOnlyField
            label={t.pipeline?.leadDetails?.labels?.cancelReason || "Motivo de Cancelación"}
            value={visit.cancellationReason || (t.pipeline?.leadDetails?.labels?.notSpecified || "No especificado")}
          />
          {visit.cancelledAt && (
            <ReadOnlyField
              label={t.pipeline?.leadDetails?.labels?.cancelDate || "Fecha de Cancelación"}
              value={new Date(visit.cancelledAt).toLocaleDateString()}
            />
          )}
          {visit.legacyNotes && (
            <ReadOnlyField label={t.pipeline?.leadDetails?.labels?.notes || "Notas"} value={visit.legacyNotes} multiline />
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="flex gap-3">
          <Button onClick={onUncancel} variant="outline" className="flex-1">
            <RotateCcw className="w-4 h-4" />
            {t.pipeline?.leadDetails?.labels?.resume || "Retomar"}
          </Button>
          <Button onClick={onDelete} variant="danger" className="flex-1">
            <Trash2 className="w-4 h-4" />
            {t.common?.delete || "Eliminar"}
          </Button>
        </div>
      )}
    </div>
  );
}

function ArchivosPanel({
  visit,
  onUpdate,
  role,
}: {
  visit: VisitDetails;
  onUpdate?: () => void;
  role?: string;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const pd = visit.projectDetails || {};
  const bill = visit.bill;

  const [docName, setDocName] = useState("");
  const [customName, setCustomName] = useState("");
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [customDocs, setCustomDocs] = useState<{ name: string; url: string }[]>(
    [],
  );
  const [fileToDelete, setFileToDelete] = useState<FileEntry | null>(null);

  const docL = t.pipeline?.leadDetails?.documents;
  const DL = {
    clientId: t.pipeline?.leadDetails?.labels?.clientId || "ID del Cliente",
    clientIdBack: t.pipeline?.leadDetails?.labels?.clientIdBack || "Reverso",
    powerBill: docL?.powerBill || "Recibo de Luz",
    homeInsurance: docL?.homeInsurance || "Seguro de Hogar",
    homeTitle: docL?.homeTitle || "Título de Propiedad",
    noc: docL?.noc || "NOC",
    exteriorScope: docL?.exteriorScope || "Exterior Scope",
    roofReport: docL?.roofReport || "Reporte de Techo",
    panelsPhotos: docL?.panelsPhotos || "Fotos de Paneles",
    closingForm: docL?.closingForm || "Formulario de Cierre",
    materialsOrder: docL?.materialsOrder || "Orden de Materiales",
    propertyPhotos: docL?.propertyPhotos || "Fotos de Propiedad",
    propertyPhoto: docL?.propertyPhoto || "Foto de Propiedad",
    hoaImage: docL?.hoaImage || "Imagen HOA",
  };

  const DOCUMENT_OPTIONS = [
    DL.clientId,
    DL.powerBill,
    DL.homeInsurance,
    DL.homeTitle,
    DL.noc,
    DL.exteriorScope,
    DL.roofReport,
    DL.panelsPhotos,
    DL.closingForm,
    DL.materialsOrder,
    DL.propertyPhotos,
    `${DL.hoaImage} 1`,
    `${DL.hoaImage} 2`,
    `${DL.hoaImage} 3`,
  ];

  useEffect(() => {
    try {
      const raw = pd.customDocs as string;
      if (raw) setCustomDocs(JSON.parse(raw));
    } catch {
      setCustomDocs([]);
    }
  }, [pd.customDocs]);

  interface FileEntry {
    name: string;
    url: string;
    fieldKey?: string;
  }

  const allFilesFlat: FileEntry[] = [];

  const addFile = (
    name: string,
    url: string | undefined | null,
    fieldKey?: string,
  ) => {
    if (!url) return;
    allFilesFlat.push({ name, url, fieldKey });
  };

  const parsedIds: string[] = [];
  try {
    if (pd.idDocumentUrl) {
      const parsed = JSON.parse(String(pd.idDocumentUrl));
      if (Array.isArray(parsed)) parsedIds.push(...parsed);
      else parsedIds.push(String(pd.idDocumentUrl));
    }
  } catch {
    if (pd.idDocumentUrl) parsedIds.push(String(pd.idDocumentUrl));
  }

  const idFront = bill?.additionalFileUrl || parsedIds[0];
  const idBack = bill?.additionalFile2Url || parsedIds[1];

  if (idFront) addFile(DL.clientId, idFront, "idDocumentUrl");
  if (idBack) addFile(`${DL.clientId} (${DL.clientIdBack})`, idBack, "idDocumentUrl2");

  const hasBillUrl = pd.electricBillUrl || bill?.imageUrl;
  if (hasBillUrl) {
    addFile(DL.powerBill, String(hasBillUrl), "electricBillUrl");
  }
  addFile(
    DL.homeInsurance,
    pd.homeInsuranceUrl ? String(pd.homeInsuranceUrl) : undefined,
    "homeInsuranceUrl",
  );
  addFile(
    DL.homeTitle,
    pd.homeTitleUrl ? String(pd.homeTitleUrl) : undefined,
    "homeTitleUrl",
  );
  addFile(DL.noc, pd.nocUrl ? String(pd.nocUrl) : undefined, "nocUrl");
  addFile(
    DL.exteriorScope,
    pd.exteriorScopeUrl ? String(pd.exteriorScopeUrl) : undefined,
    "exteriorScopeUrl",
  );
  addFile(
    DL.roofReport,
    pd.roofReportUrl ? String(pd.roofReportUrl) : undefined,
    "roofReportUrl",
  );
  addFile(
    DL.panelsPhotos,
    pd.panelsPhotoUrl ? String(pd.panelsPhotoUrl) : undefined,
    "panelsPhotoUrl",
  );
  addFile(
    DL.closingForm,
    pd.closingFormUrl ? String(pd.closingFormUrl) : undefined,
    "closingFormUrl",
  );
  addFile(
    DL.materialsOrder,
    pd.materialsOrderUrl ? String(pd.materialsOrderUrl) : undefined,
    "materialsOrderUrl",
  );
  addFile(
    `${DL.hoaImage} 1`,
    pd.hoaImage1Url ? String(pd.hoaImage1Url) : undefined,
    "hoaImage1Url",
  );
  addFile(
    `${DL.hoaImage} 2`,
    pd.hoaImage2Url ? String(pd.hoaImage2Url) : undefined,
    "hoaImage2Url",
  );
  addFile(
    `${DL.hoaImage} 3`,
    pd.hoaImage3Url ? String(pd.hoaImage3Url) : undefined,
    "hoaImage3Url",
  );

  if (pd.propertyPhotosJson) {
    try {
      const photos = JSON.parse(String(pd.propertyPhotosJson));
      if (Array.isArray(photos)) {
        photos.forEach((url: string, i: number) => {
          allFilesFlat.push({
            name: `${DL.propertyPhoto} ${i + 1}`,
            url,
            fieldKey: "propertyPhotosJson",
          });
        });
      }
    } catch {
      allFilesFlat.push({
        name: DL.propertyPhotos,
        url: String(pd.propertyPhotosJson),
        fieldKey: "propertyPhotosJson",
      });
    }
  }

  customDocs.forEach((doc) => {
    allFilesFlat.push({ name: doc.name, url: doc.url });
  });

  const handleDeleteFile = async (file: FileEntry) => {
    try {
      if (file.fieldKey) {
        // Project/Bill required file — clear the field
        if (
          file.fieldKey === "idDocumentUrl" ||
          file.fieldKey === "additionalFileUrl"
        ) {
          await fetch("/api/project-details", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visitId: visit.id, idDocumentUrl: null }),
          });
          await fetch(`/api/visits/${visit.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bill: {
                upsert: {
                  create: { additionalFileUrl: null },
                  update: { additionalFileUrl: null },
                },
              },
            }),
          });
        } else if (
          file.fieldKey === "electricBillUrl" ||
          file.fieldKey === "imageUrl"
        ) {
          await fetch("/api/project-details", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visitId: visit.id, electricBillUrl: null }),
          });
          await fetch(`/api/visits/${visit.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bill: {
                upsert: {
                  create: { imageUrl: null },
                  update: { imageUrl: null },
                },
              },
            }),
          });
        } else if (file.fieldKey === "idDocumentUrl2") {
          await fetch(`/api/visits/${visit.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bill: {
                upsert: {
                  create: {
                    additionalFile2Url: null,
                    additionalFile2Name: null,
                  },
                  update: {
                    additionalFile2Url: null,
                    additionalFile2Name: null,
                  },
                },
              },
            }),
          });
        } else if (
          file.fieldKey === "propertyPhotosJson" ||
          file.fieldKey === "idDocumentUrl"
        ) {
          let updatedArr: string[] = [];
          const currentVal = pd[file.fieldKey];
          if (currentVal) {
            try {
              const parsed = JSON.parse(String(currentVal));
              if (Array.isArray(parsed)) {
                updatedArr = parsed.filter((u) => u !== file.url);
              } else if (currentVal !== file.url) {
                updatedArr = [String(currentVal)];
              }
            } catch {
              if (currentVal !== file.url) {
                updatedArr = [String(currentVal)];
              }
            }
          }

          const finalDbVal =
            updatedArr.length > 0 ? JSON.stringify(updatedArr) : null;

          await fetch("/api/project-details", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              visitId: visit.id,
              [file.fieldKey]: finalDbVal,
            }),
          });
        } else {
          await fetch("/api/project-details", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visitId: visit.id, [file.fieldKey]: null }),
          });
        }
      } else {
        const idx = customDocs.findIndex((d) => d.url === file.url);
        if (idx === -1) return;
        const updatedDocs = customDocs.filter((_, i) => i !== idx);
        setCustomDocs(updatedDocs);
        await fetch("/api/project-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitId: visit.id,
            customDocs: JSON.stringify(updatedDocs),
          }),
        });
      }
      toast.success(t.pipeline?.leadDetails?.toasts?.fileDeleted || "Archivo eliminado");
      if (onUpdate) onUpdate();
      else router.refresh();
    } catch {
      toast.error(t.pipeline?.leadDetails?.toasts?.deleteError || "Error al eliminar");
    }
  };

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) setDocFiles(files);
  };

  const finalDocName = docName === "Otro" ? customName : docName;
  const isOptUploaded = (opt: string) => {
    if (opt === DL.propertyPhotos) {
      const propertyPhotoCount = allFilesFlat.filter(
        (f) =>
          f.name === DL.propertyPhotos ||
          f.name.startsWith(DL.propertyPhoto),
      ).length;
      return propertyPhotoCount >= 50;
    }
    if (opt === DL.clientId) {
      const idCount = allFilesFlat.filter(
        (f) =>
          f.name === DL.clientId || f.name.startsWith(DL.clientId + " "),
      ).length;
      return idCount >= 2;
    }
    return allFilesFlat.some((f) => f.name === opt);
  };
  const isAlreadyUploaded =
    docName !== "Otro" && docName !== "" && isOptUploaded(docName);

  const uploadDocument = async () => {
    if (!finalDocName.trim() || docFiles.length === 0 || isAlreadyUploaded) return;
    setUploading(true);
    const toastId = toast.loading(
      docFiles.length > 1
        ? `Subiendo ${docFiles.length} documentos...`
        : "Subiendo documento...",
    );
    try {
      const fd = new FormData();
      docFiles.forEach((file) => fd.append("files", file));
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      if (!uploadRes.ok) throw new Error("Upload failed");
      const data = await uploadRes.json();
      const uploadedUrls: string[] = data.urls || (data.url ? [data.url] : []);
      if (uploadedUrls.length === 0) throw new Error("No URL returned");

      const finalName = finalDocName.trim();
      const fieldMap: Record<string, string> = {
        [DL.clientId]: "idDocumentUrl",
        [DL.powerBill]: "electricBillUrl",
        [DL.homeInsurance]: "homeInsuranceUrl",
        [DL.homeTitle]: "homeTitleUrl",
        [DL.noc]: "nocUrl",
        [DL.exteriorScope]: "exteriorScopeUrl",
        [DL.roofReport]: "roofReportUrl",
        [DL.panelsPhotos]: "panelsPhotoUrl",
        [DL.closingForm]: "closingFormUrl",
        [DL.materialsOrder]: "materialsOrderUrl",
        [`${DL.hoaImage} 1`]: "hoaImage1Url",
        [`${DL.hoaImage} 2`]: "hoaImage2Url",
        [`${DL.hoaImage} 3`]: "hoaImage3Url",
      };

      const dbField = fieldMap[finalName];
      const isArrayField =
        finalName === DL.propertyPhotos || finalName === DL.clientId;

      if (isArrayField) {
        const targetDbField =
          finalName === DL.propertyPhotos
            ? "propertyPhotosJson"
            : "idDocumentUrl";
        let arr: string[] = [];
        if (pd[targetDbField]) {
          try {
            const parsed = JSON.parse(String(pd[targetDbField]));
            if (Array.isArray(parsed)) arr = parsed;
            else arr = [String(pd[targetDbField])];
          } catch {
            arr = [String(pd[targetDbField])];
          }
        }
        arr = [...arr, ...uploadedUrls];
        await fetch("/api/project-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitId: visit.id,
            [targetDbField]: JSON.stringify(arr),
          }),
        });
      } else if (dbField) {
        await fetch("/api/project-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visitId: visit.id, [dbField]: uploadedUrls[0] }),
        });
      } else {
        const newDocs = uploadedUrls.map((url, idx) => ({
          name:
            docFiles.length > 1
              ? `${finalName} (${docFiles[idx]?.name || idx + 1})`
              : finalName,
          url,
        }));
        const updatedDocs = [...customDocs, ...newDocs];
        setCustomDocs(updatedDocs);
        await fetch("/api/project-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitId: visit.id,
            customDocs: JSON.stringify(updatedDocs),
          }),
        });
      }

      setDocName("");
      setCustomName("");
      setDocFiles([]);
      toast.dismiss(toastId);
      toast.success(
        docFiles.length > 1
          ? `${docFiles.length} documentos subidos`
          : (t.pipeline?.leadDetails?.toasts?.docUploaded || "Documento subido"),
      );
      if (onUpdate) onUpdate();
      else router.refresh();
    } catch {
      toast.dismiss(toastId);
      toast.error(
        t.pipeline?.leadDetails?.toasts?.docUploadError ||
          "Error al subir documento",
      );
    } finally {
      setUploading(false);
    }
  };

  const noFiles = allFilesFlat.length === 0;

  const closeRequested = (() => {
    if (!visit?.contractFields) return false;
    try {
      return !!JSON.parse(visit.contractFields)?.closeRequestedAt;
    } catch {
      return false;
    }
  })();

  const isFinished =
    visit.stage === "CLOSED" ||
    visit.stage === "CANCELLED" ||
    (visit.stage === "PROJECT" && closeRequested);
  const canUpload = role !== "ADMIN" && !isFinished;
  const canDelete = role !== "ADMIN" && !isFinished;

  if (noFiles) {
    return (
      <div className="space-y-6">
        {canUpload && (
          <div className="mb-6 p-4 glass-panel rounded-xl">
            <h4 className="text-sm font-semibold mb-3">{t.pipeline?.leadDetails?.labels?.addDocument || "Agregar Documento"}</h4>
            <div className="flex flex-col gap-2">
              <div className="flex gap-2 flex-wrap">
                <select
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm"
                >
                  <option value="">{t.pipeline?.leadDetails?.labels?.selectDocument || "Selecciona un documento"}</option>
                  {DOCUMENT_OPTIONS.map((opt) => {
                    const uploaded = isOptUploaded(opt);
                    return (
                      <option key={opt} value={opt} disabled={uploaded}>
                        {opt}
                        {uploaded ? ` (${t.pipeline?.leadDetails?.labels?.alreadyUploaded || "Ya subido"})` : ""}
                      </option>
                    );
                  })}
                  <option value="Otro">{t.pipeline?.leadDetails?.labels?.otherSpecify || "Otro (Especificar)"}</option>
                </select>
                {docName === "Otro" && (
                  <input
                    type="text"
                    placeholder={t.pipeline?.leadDetails?.placeholders?.docName || "Nombre del documento"}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm"
                  />
                )}
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,application/pdf"
                  onChange={(e) => {
                    handleDocUpload(e);
                    e.target.value = "";
                  }}
                  className="text-sm text-on-surface file:mr-2 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-primary file:text-on-primary file:text-xs cursor-pointer"
                />
                <Button
                  onClick={uploadDocument}
                  disabled={
                    uploading ||
                    !finalDocName.trim() ||
                    docFiles.length === 0 ||
                    isAlreadyUploaded
                  }
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : docFiles.length > 1 ? (
                    `${t.pipeline?.leadDetails?.labels?.upload || "Subir"} (${docFiles.length})`
                  ) : (
                    t.pipeline?.leadDetails?.labels?.upload || "Subir"
                  )}
                </Button>
                {docFiles.length > 0 && (
                  <span className="text-xs text-primary font-medium flex items-center">
                    {docFiles.length} {docFiles.length === 1 ? "archivo seleccionado" : "archivos seleccionados"}
                  </span>
                )}
              </div>
              {isAlreadyUploaded && (
                <p className="text-xs text-red-500 font-medium">
                  {t.pipeline?.leadDetails?.labels?.fileAlreadyExists || "Ya se encuentra el archivo, no se necesita otro"}
                </p>
              )}
            </div>
          </div>
        )}
        <div className="flex flex-col items-center justify-center py-12 text-on-surface-variant">
          <FileText className="w-16 h-16 mb-4 opacity-30" />
          <p className="text-lg font-medium">{t.pipeline?.leadDetails?.labels?.noFiles || "No hay archivos disponibles"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {canUpload && (
        <div className="mb-6 p-4 glass-panel rounded-xl">
          <h4 className="text-sm font-semibold mb-3">{t.pipeline?.leadDetails?.labels?.addDocument || "Agregar Documento"}</h4>
          <div className="flex flex-col gap-2">
            <div className="flex gap-2 flex-wrap">
              <select
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm"
              >
                <option value="">{t.pipeline?.leadDetails?.labels?.selectDocument || "Selecciona un documento"}</option>
                {DOCUMENT_OPTIONS.map((opt) => {
                  const uploaded = isOptUploaded(opt);
                  return (
                    <option key={opt} value={opt} disabled={uploaded}>
                      {opt}
                      {uploaded ? " (Ya subido)" : ""}
                    </option>
                  );
                })}
                <option value="Otro">{t.pipeline?.leadDetails?.labels?.otherSpecify || "Otro (Especificar)"}</option>
              </select>
              {docName === "Otro" && (
                <input
                  type="text"
                  placeholder={t.pipeline?.leadDetails?.placeholders?.docName || "Nombre del documento"}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm"
                />
              )}
              <input
                type="file"
                multiple
                accept="image/*,.pdf,application/pdf"
                onChange={(e) => {
                  handleDocUpload(e);
                  e.target.value = "";
                }}
                className="text-sm text-on-surface file:mr-2 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-primary file:text-on-primary file:text-xs cursor-pointer"
              />
              <Button
                onClick={uploadDocument}
                disabled={
                  uploading ||
                  !finalDocName.trim() ||
                  docFiles.length === 0 ||
                  isAlreadyUploaded
                }
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : docFiles.length > 1 ? (
                  `${t.pipeline?.leadDetails?.labels?.upload || "Subir"} (${docFiles.length})`
                ) : (
                  t.pipeline?.leadDetails?.labels?.upload || "Subir"
                )}
              </Button>
              {docFiles.length > 0 && (
                <span className="text-xs text-primary font-medium flex items-center">
                  {docFiles.length} {docFiles.length === 1 ? "archivo seleccionado" : "archivos seleccionados"}
                </span>
              )}
            </div>
            {isAlreadyUploaded && (
              <p className="text-xs text-red-500 font-medium">
                ya se encuentra el archivo no se necesita otro
              </p>
            )}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {allFilesFlat.map((file, i) => {
          const isImage = /\.(jpg|jpeg|png|gif|webp|svg|heic|heif)$/i.test(
            file.url,
          );
          return (
            <motion.div
              key={i}
              className="glass-panel rounded-xl overflow-hidden border border-outline-variant/30 relative group"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              {canDelete && (
                <button
                  onClick={() => setFileToDelete(file)}
                  className="absolute top-1 left-1 z-10 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                  title={t.pipeline?.leadDetails?.labels?.removeFile || "Eliminar archivo"}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="aspect-square bg-surface-container-low flex flex-col items-center justify-center overflow-hidden hover:opacity-90 transition-opacity"
              >
                {isImage ? (
                  <img
                    src={file.url}
                    alt={file.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 p-2 text-center">
                    <FileText className="w-12 h-12 text-on-surface-variant opacity-50" />
                    <span className="text-[10px] text-on-surface-variant font-medium uppercase">
                      {/\.pdf($|\?)/i.test(file.url) ? "PDF" : "Archivo"}
                    </span>
                  </div>
                )}
              </a>
              <div className="p-3">
                <p className="text-xs font-medium text-on-surface truncate">
                  {file.name}
                </p>
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline text-xs flex items-center gap-1 mt-1"
                >
                  <Eye className="w-3 h-3" /> Ver
                </a>
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {fileToDelete && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-deep-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-surface rounded-2xl shadow-2xl p-6 max-w-sm w-full text-center border border-outline-variant/30 relative"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              <h3 className="text-xl font-bold text-on-surface mb-2">
                {t.pipeline?.leadDetails?.labels?.deleteDocumentTitle || "Eliminar Documento"}
              </h3>
              <p className="text-on-surface-variant mb-6 text-sm">
                {t.pipeline?.leadDetails?.labels?.deleteDocumentConfirm || "¿Quieres eliminar este documento?"}
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  onClick={() => setFileToDelete(null)}
                  className="flex-1"
                >
                  {t.common?.no || "No"}
                </Button>
                <Button
                  onClick={async () => {
                    await handleDeleteFile(fileToDelete);
                    setFileToDelete(null);
                  }}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0"
                >
                  {t.common?.yes || "Sí"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HistorialPanel({
  history,
  loading,
}: {
  history: HistoryEntry[];
  loading: boolean;
}) {
  const { t } = useLocale();
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-on-surface-variant">
        <Clock className="w-16 h-16 mb-4 opacity-30" />
        <p className="text-lg font-medium">{t.pipeline?.leadDetails?.labels?.noHistory || "No hay historial disponible"}</p>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="absolute left-[19px] top-2 bottom-2 w-0.5 bg-outline-variant/40" />
      <div className="space-y-6">
        {history.map((entry, idx) => (
          <div key={idx} className="relative pl-12">
            <div
              className="absolute left-0 top-1 w-10 h-10 rounded-full flex items-center justify-center border-2"
              style={{
                backgroundColor: getTimelineColor(entry.action) + "20",
                borderColor: getTimelineColor(entry.action),
              }}
            >
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: getTimelineColor(entry.action) }}
              />
            </div>
            <div className="glass-panel rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: getTimelineColor(entry.action) + "20",
                    color: getTimelineColor(entry.action),
                  }}
                >
                  {entry.action}
                </span>
                <span className="text-xs text-on-surface-variant">
                  {entry.date}
                </span>
              </div>
              <p className="text-sm font-medium text-on-surface">
                {entry.userName}
              </p>
              {entry.details && (
                <p className="text-xs text-on-surface-variant mt-1">
                  {entry.details}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`glass-panel rounded-xl p-6 ${className}`}>
      <h3 className="font-semibold text-lg mb-4 flex items-center gap-2 text-on-surface">
        <Icon className="w-5 h-5 text-primary" />
        {title}
      </h3>
      {children}
    </div>
  );
}

function UploadField({
  label,
  preview,
  onChange,
  onClear,
  readOnly,
}: {
  label: string;
  preview: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  readOnly?: boolean;
}) {
  const { t } = useLocale();
  if (preview) {
    const isPdf = /\.pdf($|\?)/i.test(preview);
    return (
      <div className="space-y-2">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
          {label}
        </label>
        <motion.div
          className="relative"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <a
            href={preview}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl overflow-hidden hover:opacity-95 transition-opacity"
          >
            {isPdf ? (
              <div className="w-full h-40 rounded-xl border border-outline-variant bg-surface-container-low flex flex-col items-center justify-center gap-2">
                <FileText className="w-10 h-10 text-primary" />
                <span className="text-xs font-medium text-on-surface-variant">Documento PDF</span>
              </div>
            ) : (
              <img
                src={preview}
                alt="Preview"
                className="w-full h-40 object-cover rounded-xl"
              />
            )}
          </a>
          <a
            href={preview}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-medium flex items-center gap-1 hover:bg-black/85 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            {t.common?.view || "Ver"}
          </a>
          {!readOnly && (
            <button
              type="button"
              onClick={onClear}
              className="absolute top-2 right-2 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-black/70"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </motion.div>
      </div>
    );
  }
  if (readOnly) {
    return (
      <div className="space-y-2">
        <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
          {label}
        </label>
        <p className="text-sm text-on-surface-variant italic">{t.pipeline?.leadDetails?.labels?.notUploaded || "No subido"}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
        {label}
      </label>
      <label className="w-full h-32 border-2 border-dashed border-outline-variant rounded-xl flex flex-col items-center justify-center bg-surface-container-lowest hover:bg-primary/5 transition-colors cursor-pointer group">
        <Upload className="w-6 h-6 text-on-surface-variant group-hover:text-primary transition-colors" />
        <span className="text-xs text-on-surface-variant mt-1">
          {t.pipeline?.leadDetails?.labels?.clickToUpload || "Haz clic para subir archivo"}
        </span>
        <input
          type="file"
          accept="image/*,.pdf,application/pdf"
          onChange={(e) => {
            onChange(e);
            e.target.value = "";
          }}
          className="sr-only"
        />
      </label>
    </div>
  );
}

// Two-file upload field used for t.pipeline?.leadDetails?.labels?.clientId || "ID del Cliente" (front + back of
// the client's ID). The first file is required to mark the field as
// uploaded; the second is optional. Up to 2 files can be stored; once
// 2 are present the upload zones are hidden.
type IdSlot = { url: string; name?: string | null };

function IdUploadField({
  label,
  files,
  onUpload,
  onClear,
  readOnly,
}: {
  label: string;
  files: IdSlot[];
  onUpload: (slot: "first" | "second", file: File) => void;
  onClear: (slot: "first" | "second") => void;
  readOnly?: boolean;
}) {
  const { t } = useLocale();
  const first = files[0];
  const second = files[1];

  const renderSlot = (
    slot: IdSlot | undefined,
    slotKey: "first" | "second",
    position: string,
  ) => {
    if (slot?.url) {
      const isPdf = /\.pdf($|\?)/i.test(slot.url);
      return (
        <motion.div
          key={`${slotKey}-preview`}
          className="relative"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <a
            href={slot.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl overflow-hidden hover:opacity-95 transition-opacity"
          >
            {isPdf ? (
              <div className="w-full h-32 rounded-xl border border-outline-variant bg-surface-container-low flex flex-col items-center justify-center gap-1.5">
                <FileText className="w-8 h-8 text-primary" />
                <span className="text-[11px] font-medium text-on-surface-variant truncate max-w-[90%] px-2">
                  {slot.name || "PDF"}
                </span>
              </div>
            ) : (
              <img
                src={slot.url}
                alt={slot.name || position}
                className="w-full h-32 object-cover rounded-xl"
              />
            )}
          </a>
          <a
            href={slot.url}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-1 right-1 text-[10px] px-2 py-0.5 rounded bg-black/70 text-white flex items-center gap-1 hover:bg-black/85 transition-colors"
          >
            <Eye className="w-3 h-3" />
            {t.common?.view || "Ver"}
          </a>
          {!readOnly && (
            <button
              type="button"
              onClick={() => onClear(slotKey)}
              className="absolute top-2 right-2 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-black/70"
              aria-label={`Quitar ${position.toLowerCase()}`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="absolute bottom-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-black/60 text-white">
            {position}
          </span>
        </motion.div>
      );
    }
    if (readOnly) {
      return (
        <p className="text-sm text-on-surface-variant italic">
          {position} {t.pipeline?.leadDetails?.labels?.notUploaded || "no subido"}
        </p>
      );
    }
    return (
      <label className="w-full h-28 border-2 border-dashed border-outline-variant rounded-xl flex flex-col items-center justify-center bg-surface-container-lowest hover:bg-primary/5 transition-colors cursor-pointer group">
        <Upload className="w-5 h-5 text-on-surface-variant group-hover:text-primary transition-colors" />
        <span className="text-[11px] text-on-surface-variant mt-0.5">
          {t.pipeline?.leadDetails?.labels?.upload || "Subir"} {position.toLowerCase()}
        </span>
        <input
          type="file"
          accept="image/*,.pdf,application/pdf"
          multiple={slotKey === "first" && !second}
          onChange={(e) => {
            const selectedFiles = Array.from(e.target.files || []);
            if (selectedFiles.length > 1 && slotKey === "first" && !second) {
              onUpload("first", selectedFiles[0]);
              onUpload("second", selectedFiles[1]);
            } else if (selectedFiles.length > 0) {
              onUpload(slotKey, selectedFiles[0]);
            }
            e.target.value = "";
          }}
          className="sr-only"
        />
      </label>
    );
  };

  const slot1 = first ? { url: first.url, name: first.name } : undefined;
  const slot2 = second ? { url: second.url, name: second.name } : undefined;

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
        {label}
      </label>
      <div className="grid grid-cols-2 gap-3">
        {renderSlot(slot1, "first", t.pipeline?.leadDetails?.labels?.clientIdFront || "Frente")}
        {renderSlot(slot2, "second", t.pipeline?.leadDetails?.labels?.clientIdBack || "Reverso")}
      </div>
      {!readOnly && !first && !second && (
        <p className="text-[11px] text-on-surface-variant">
          {t.pipeline?.leadDetails?.labels?.idUploadHint || "Sube al menos 1 archivo. Puedes agregar un segundo (reverso del ID)."}
        </p>
      )}
    </div>
  );
}

function ReadOnlyField({
  label,
  value,
  linkUrl,
  multiline,
}: {
  label: string;
  value: string;
  linkUrl?: string;
  multiline?: boolean;
}) {
  const { t } = useLocale();
  const parsedLinks = (() => {
    if (!linkUrl) return [];
    const trimmed = linkUrl.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => String(u).trim()).filter(Boolean);
      }
    } catch {
      // Not JSON array
    }
    return [trimmed];
  })();

  return (
    <div>
      <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
        {label}
      </label>
      {parsedLinks.length > 0 ? (
        <div className="mt-1 flex flex-wrap gap-2">
          {parsedLinks.map((url, idx) => (
            <a
              key={idx}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline text-sm flex items-center gap-1"
            >
              <Eye className="w-3 h-3" />{" "}
              {parsedLinks.length > 1
                ? `${t.common?.view || "Ver"} ${idx + 1}`
                : t.common?.view || "Ver"}
            </a>
          ))}
        </div>
      ) : multiline ? (
        <p className="mt-1 text-on-surface whitespace-pre-wrap">{value}</p>
      ) : (
        <p className="mt-1 text-on-surface">{value}</p>
      )}
    </div>
  );
}

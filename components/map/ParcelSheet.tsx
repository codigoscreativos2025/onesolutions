"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { CreateLeadModal } from "@/components/leads/CreateLeadModal";
import {
  DoorOpen,
  X,
  User,
  DoorClosed,
  ThumbsDown,
  Clock,
  UserX,
  Home,
  Loader2,
} from "lucide-react";
import { NotesPanel } from "@/components/lead/NotesPanel";

import { useLocale } from "@/lib/locale-context";
import { getPropertyClassLabel } from "@/lib/utils";
import { useMapPermissions } from "@/hooks/useMapPermissions";
import type { MapUser, MapParcel } from "@/types/map";

interface TagObject {
  name: string;
  color: string;
  date: string;
}

interface NotAvailTag {
  id: number;
  name: string;
  color: string;
}

interface Parcel {
  id: string;
  externalId?: string;
  address: string;
  ownerName?: string;
  status: "AVAILABLE" | "LEAD" | "CUSTOMER";
  metadata?: string;
  geometry?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  ownerOccupied?: boolean;
  parcelTags?: string;
  parcelNotes?: string;
  setter?: { id: number; name: string; role?: string };
  visits?: {
    id: number;
    stage: string;
    outcome?: string;
    closerId?: number | null;
    createdAt?: string;
    legacyNotes?: string;
    setter?: { id: number; name: string; role?: string };
    projects?: { projectType: { name: string } }[];
    notAvailableTags?: { tag: NotAvailTag; notes?: string }[];
  }[];
}

interface ParcelSheetProps {
  parcel: Parcel | null;
  isFetching?: boolean;
  onClose: () => void;
  onClaim: (parcelId: string) => Promise<{ id: string } | void>;
  onVisitStarted: () => void;
  onParcelUpdated?: (updated: Parcel) => void;
  onQuickTagApplied?: () => void;

  userRole: string;
  userId: string;
  userCloserId?: number | null;
}

export function ParcelSheet({
  parcel,
  isFetching = false,
  onClose,
  onClaim,
  onVisitStarted,
  onParcelUpdated,
  onQuickTagApplied,
  userRole,
  userId,
  userCloserId,
}: ParcelSheetProps) {
  const { t } = useLocale();
  const router = useRouter();
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState("");

  const [showLeadModal, setShowLeadModal] = useState(false);
  const [showConfirmClaim, setShowConfirmClaim] = useState(false);
  const [visitNotAvailTags, setVisitNotAvailTags] = useState<NotAvailTag[]>([]);

  const mapUser: MapUser = {
    id: userId,
    role: userRole,
    closerId: userCloserId,
  };
  const {
    canEditNotes,
    canChangeTags,
    canCreateLead,
    canViewDetails,
    blockedReason,
  } = useMapPermissions(mapUser, parcel as any);

  const isSavingRef = useRef(false);

  const saveTagsAuto = useCallback(
    async (newTags: TagObject[]) => {
      if (!parcel || isSavingRef.current) return;

      // Optimistic update
      const prevParcel = { ...parcel };
      const updatedParcel = { ...parcel, parcelTags: JSON.stringify(newTags) };
      if (onParcelUpdated) onParcelUpdated(updatedParcel);

      isSavingRef.current = true;
      try {
        const res = await fetch(
          `/api/parcels/${encodeURIComponent(parcel.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              parcelTags: JSON.stringify(newTags),
              visitedStatus: newTags[0]?.name || "DOOR_KNOCK",
              address: parcel.address,
              geometry: parcel.geometry,
              externalId: parcel.externalId,
            }),
          },
        );
        if (res.ok) {
          // We know newTags is correct. Keep the tags!
          if (onParcelUpdated)
            onParcelUpdated({ ...parcel, parcelTags: JSON.stringify(newTags) });
          if (onQuickTagApplied) onQuickTagApplied();
        } else {
          console.error("Failed to save parcel tags:", res.status);
          if (onParcelUpdated) onParcelUpdated(prevParcel);
        }
      } catch {
        if (onParcelUpdated) onParcelUpdated(prevParcel);
      } finally {
        isSavingRef.current = false;
      }
    },
    [parcel, onParcelUpdated],
  );

  const handleQuickTag = async (name: string, color: string) => {
    const newTags = [{ name, color, date: new Date().toISOString() }];
    await saveTagsAuto(newTags);
  };
  useEffect(() => {
    setShowConfirmClaim(false);
    if (!parcel) {
      setVisitNotAvailTags([]);
      return;
    }

    const pId = parcel.id;
    if (!pId) return;

    const latestVisit = parcel.visits?.[0];
    if (latestVisit?.notAvailableTags) {
      setVisitNotAvailTags(
        latestVisit.notAvailableTags.map(
          (vt: { tag: NotAvailTag; notes?: string }) => ({
            ...vt.tag,
          }),
        ),
      );
    } else {
      setVisitNotAvailTags([]);
    }
  }, [parcel?.id]);

  if (!parcel) return null;

  if (isFetching) {
    return (
      <div className="fixed inset-y-0 right-0 z-[1000] w-full sm:w-96 glass-panel border-l border-glass-border shadow-[-10px_0_40px_rgba(0,0,0,0.1)] flex flex-col justify-center items-center h-full animate-slide-in-right">
        <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
        <p className="text-on-surface-variant font-medium text-sm">
          {t.common.loading}
        </p>
      </div>
    );
  }

  const STAGE_MAP: Record<string, string> = {
    IN_PROGRESS: "Lead",
    PROPOSAL_ACCEPTED: "Lead Potencial",
    PROJECT: "En Proyecto",
    CLOSED: "Proyecto Cerrado",
    CANCELLED: "Cancelado",
  };

  const getStageLabel = (p: Parcel): string => {
    const latestVisit = p.visits?.[0];
    return latestVisit?.stage ? STAGE_MAP[latestVisit.stage] || "Lead" : "Lead";
  };

  const metadata = (() => {
    if (!parcel.metadata) return {};
    try {
      return JSON.parse(parcel.metadata);
    } catch {
      return {};
    }
  })();

  const canVisit =
    userRole === "SETTER" ||
    userRole === "SETTER_JR" ||
    userRole === "CLOSER" ||
    userRole === "TRAINEE";
  const isTakenByMe = parcel.setter?.id === parseInt(userId);
  const activeVisits =
    parcel.visits?.filter(
      (v) => v.stage !== "CANCELLED" && v.stage !== "CLOSED",
    ) || [];
  const hasActiveLead = activeVisits.length > 0;
  const isAvailable = parcel.status === "AVAILABLE" && !hasActiveLead;
  const closedVisits = parcel.visits?.filter((v) => v.stage === "CLOSED") || [];
  const hasPriorProjects = closedVisits.length > 0;

  const tags: TagObject[] = (() => {
    try {
      return parcel.parcelTags ? JSON.parse(parcel.parcelTags) : [];
    } catch {
      return [];
    }
  })();

  const fullAddress = [
    parcel.city || metadata.city,
    parcel.state || metadata.state,
    parcel.zipCode || metadata.zipCode,
  ]
    .filter(Boolean)
    .join(", ");

  const handleKnockDoor = async () => {
    if (claiming) return;
    setClaimError("");
    setClaiming(true);
    try {
      let navigateId = parcel.id;
      if (isAvailable || hasPriorProjects) {
        const claimed = await onClaim(parcel.id);
        if (claimed) {
          navigateId = claimed.id;
        }
      }
      onVisitStarted();
      router.push(`/visit/${navigateId}`);
    } catch (e) {
      setClaimError(
        e instanceof Error ? e.message : "Error al reclamar parcela",
      );
    } finally {
      setClaiming(false);
      setShowConfirmClaim(false);
    }
  };

  return (
    <>
      <div className="fixed inset-y-0 right-0 z-[1000] w-full sm:w-96 glass-panel border-l border-glass-border shadow-[-10px_0_40px_rgba(0,0,0,0.1)] flex flex-col max-h-screen sm:max-h-none animate-slide-in-right pb-16">
        <div className="flex justify-between items-center p-4 border-b border-glass-border">
          <div className="flex items-center gap-2">
            <StatusBadge
              status={parcel.status}
              stageLabel={
                parcel.status === "LEAD" ? getStageLabel(parcel) : undefined
              }
            />
            {parcel.setter && (
              <span className="text-on-surface-variant text-xs">
                {" "}
                <Link
                  href={`/profile/${parcel.setter.id}`}
                  className="hover:underline"
                >
                  {parcel.setter.name}
                </Link>
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div>
            <h2 className="font-headline text-xl font-bold text-on-surface mb-1">
              {parcel.address === "Sin dirección" ||
              parcel.address === "Sin direccion"
                ? t.map.noAddress
                : parcel.address}
            </h2>
            {fullAddress && (
              <p className="text-on-surface-variant text-sm">{fullAddress}</p>
            )}
            {parcel.ownerName && (
              <p className="text-on-surface-variant flex items-center gap-2 mt-1">
                <User className="w-4 h-4" />
                {parcel.ownerName}
              </p>
            )}
          </div>

          {tags.length > 0 && (
            <div
              className="rounded-xl p-3 flex items-center gap-2"
              style={{
                backgroundColor: `${tags[0].color}15`,
                borderLeft: `4px solid ${tags[0].color}`,
              }}
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: tags[0].color }}
              />
              <span
                className="text-sm font-bold"
                style={{ color: tags[0].color }}
              >
                {(() => {
                  const tagMap: Record<string, string> = {
                    "NO ABRIO": t.map.tagNoAnswer,
                    "No abrió": t.map.tagNoAnswer,
                    "NO LE INTERESA": t.map.tagNotInterested,
                    "No le interesa": t.map.tagNotInterested,
                    "PASAR LUEGO": t.map.tagPassLater,
                    "Pasar luego": t.map.tagPassLater,
                    "No esta el propietario": t.map.tagOwnerNotPresent,
                    "NO VIVE EL PROPIETARIO": t.map.tagOwnerNotResident,
                  };
                  return tagMap[tags[0].name] || tags[0].name;
                })()}
              </span>
            </div>
          )}

          {hasPriorProjects && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                {t.map.projectHistory}
              </h3>
              {closedVisits.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/15 flex justify-between items-start"
                >
                  <div className="text-sm">
                    <p className="font-medium text-on-surface">
                      {t.map.closedBy} {v.setter?.name || "Desconocido"}
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      {t.map.projects}:{" "}
                      {v.projects?.map((p) => p.projectType.name).join(", ") ||
                        "N/A"}
                    </p>
                    {v.createdAt && (
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {new Date(v.createdAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  {userRole !== "SETTER_JR" &&
                    (userRole !== "SETTER" ||
                      v.setter?.id === parseInt(userId)) && (
                      <Link
                        href={`/lead/${v.id}`}
                        target="_blank"
                        className="text-primary text-xs hover:underline shrink-0 ml-2"
                      >
                        {t.common.view}
                      </Link>
                    )}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {metadata.owner != null && metadata.owner !== "" && (
              <InfoCard label={t.map.owner} value={metadata.owner} />
            )}
            {metadata.property_class != null &&
              metadata.property_class !== "" && (
                <InfoCard
                  label={t.map.propertyClass}
                  value={getPropertyClassLabel(metadata.property_class)}
                />
              )}
            {metadata.acreage != null && metadata.acreage !== "" && (
              <InfoCard label={t.map.acres} value={metadata.acreage} />
            )}
            {metadata.land_value != null && metadata.land_value !== "" && (
              <InfoCard
                label={t.map.landValue}
                value={`$${Number(metadata.land_value).toLocaleString()}`}
              />
            )}
            {metadata.building_value != null &&
              metadata.building_value !== "" && (
                <InfoCard
                  label={t.map.buildingValue}
                  value={`$${Number(metadata.building_value).toLocaleString()}`}
                />
              )}
            {metadata.roofAge != null && (
              <InfoCard label={t.map.roofAge} value={metadata.roofAge} />
            )}
            {metadata.utility != null && (
              <InfoCard label={t.map.utility} value={metadata.utility} />
            )}
            {metadata.solarPotential != null && (
              <InfoCard
                label={t.map.solarPotential}
                value={metadata.solarPotential}
              />
            )}
            {parcel.ownerOccupied !== undefined && (
              <InfoCard
                label={t.map.type}
                value={
                  parcel.ownerOccupied ? t.map.ownerOccupied : t.map.rented
                }
              />
            )}
            <InfoCard
              label={t.map.status}
              value={
                parcel.status === "LEAD"
                  ? getStageLabel(parcel)
                  : parcel.status === "AVAILABLE"
                    ? t.map.available
                    : parcel.status === "CUSTOMER"
                      ? t.map.customer
                      : t.map.available
              }
            />
          </div>

          {canChangeTags && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickTag("NO ABRIO", "#ef4444")}
                  className="text-white text-xs hover:opacity-90 border-transparent"
                  style={{ backgroundColor: "#ef4444" }}
                >
                  <DoorClosed className="w-3.5 h-3.5 mr-1" />
                  {t.map.tagNoAnswer}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickTag("NO LE INTERESA", "#f97316")}
                  className="text-white text-xs hover:opacity-90 border-transparent"
                  style={{ backgroundColor: "#f97316" }}
                >
                  <ThumbsDown className="w-3.5 h-3.5 mr-1" />
                  {t.map.tagNotInterested}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickTag("PASAR LUEGO", "#3b82f6")}
                  className="text-white text-xs hover:opacity-90 border-transparent"
                  style={{ backgroundColor: "#3b82f6" }}
                >
                  <Clock className="w-3.5 h-3.5 mr-1" />
                  {t.map.tagPassLater}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handleQuickTag("No esta el propietario", "#a855f7")
                  }
                  className="text-white text-xs hover:opacity-90 border-transparent"
                  style={{ backgroundColor: "#a855f7" }}
                >
                  <UserX className="w-3.5 h-3.5 mr-1" />
                  {t.map.tagOwnerNotPresent}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handleQuickTag("NO VIVE EL PROPIETARIO", "#eab308")
                  }
                  className="text-white text-xs hover:opacity-90 border-transparent"
                  style={{ backgroundColor: "#eab308" }}
                >
                  <Home className="w-3.5 h-3.5 mr-1" />
                  {t.map.tagOwnerNotResident}
                </Button>
              </div>
            </>
          )}

          {canEditNotes && (
            <NotesPanel
              parcelId={parcel.id}
              parcelData={{
                address: parcel.address,
                geometry: parcel.geometry,
                externalId: parcel.externalId,
              }}
            />
          )}

          {parcel.status === "CUSTOMER" && (
            <div className="p-4 rounded-xl bg-primary/10 border border-primary/20">
              <p className="text-sm text-primary font-medium">
                {t.map.completedCustomer}
              </p>
            </div>
          )}

          {visitNotAvailTags.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                {t.map.visitHistory}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {visitNotAvailTags.map((vt, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                    style={{
                      backgroundColor: vt.color + "20",
                      color: vt.color,
                      border: `1px solid ${vt.color}40`,
                    }}
                  >
                    {(() => {
                      const tagMap: Record<string, string> = {
                        "NO ABRIO": t.map.tagNoAnswer,
                        "No abrió": t.map.tagNoAnswer,
                        "NO LE INTERESA": t.map.tagNotInterested,
                        "No le interesa": t.map.tagNotInterested,
                        "PASAR LUEGO": t.map.tagPassLater,
                        "Pasar luego": t.map.tagPassLater,
                        "No esta el propietario": t.map.tagOwnerNotPresent,
                        "NO VIVE EL PROPIETARIO": t.map.tagOwnerNotResident,
                      };
                      return tagMap[vt.name] || vt.name;
                    })()}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="p-4 border-t border-glass-border space-y-3">
          {claimError && (
            <p className="text-sm text-error bg-error/10 px-3 py-2 rounded-lg">
              {claimError}
            </p>
          )}

          {canCreateLead && (
            <div className="flex flex-col gap-3">
              {!showConfirmClaim ? (
                <Button
                  onClick={() => setShowConfirmClaim(true)}
                  disabled={claiming}
                  className="w-full bg-brand-green hover:bg-brand-green/90 text-white py-6 text-lg rounded-xl shadow-md"
                >
                  <DoorOpen className="w-5 h-5 mr-2" />
                  {t.map.knockDoor}
                </Button>
              ) : (
                <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/30 space-y-3">
                  <p className="text-sm font-medium text-on-surface text-center">
                    {t.map.confirmCreateLead}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setShowConfirmClaim(false)}
                      disabled={claiming}
                    >
                      {t.common.cancel}
                    </Button>
                    <Button
                      className="flex-1 bg-brand-green hover:bg-brand-green/90 text-white"
                      onClick={handleKnockDoor}
                      disabled={claiming}
                    >
                      {claiming ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        t.common.confirm
                      )}
                    </Button>
                  </div>
                </div>
              )}

              <Button variant="ghost" onClick={onClose} className="w-full mt-2">
                {t.common.close}
              </Button>
            </div>
          )}

          {hasActiveLead && (
            <>
              <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-surface-container-low border border-outline-variant/30">
                <span className="w-3 h-3 rounded-full bg-green-500 inline-block shrink-0" />
                <span className="text-sm text-on-surface-variant">
                  {t.map.takenBy}
                </span>
              </div>

              {activeVisits.map((v, i) => (
                <div
                  key={v.id || i}
                  className="bg-surface-container-low border border-outline-variant/30 rounded-xl p-4 my-2"
                >
                  <div className="flex items-center gap-2 text-sm text-on-surface">
                    <User className="w-4 h-4 text-primary shrink-0" />
                    <span className="font-medium">
                      {v.setter?.name || "Desconocido"}
                    </span>
                    <span className="text-on-surface-variant">|</span>
                    <span className="text-on-surface-variant">
                      {v.createdAt
                        ? new Date(v.createdAt).toLocaleDateString()
                        : t.map.unknownDate}
                    </span>
                  </div>
                  {v.projects && v.projects.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {v.projects.map((p, idx) => (
                        <span
                          key={idx}
                          className="text-xs font-semibold text-green-700 bg-green-100 dark:bg-green-500/10 dark:text-green-400 px-2.5 py-1 rounded-md"
                        >
                          {p.projectType.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {v.legacyNotes && (
                    <div className="mt-3 p-3 bg-white/50 dark:bg-black/20 rounded-lg border border-outline-variant/30 text-sm text-on-surface">
                      <span className="font-semibold block mb-1 text-primary">
                        {t.map.leadNotes}
                      </span>
                      <p className="whitespace-pre-wrap">{v.legacyNotes}</p>
                    </div>
                  )}
                </div>
              ))}

              {activeVisits[0]?.id &&
                (() => {
                  const visit = activeVisits[0];
                  return (
                    <>
                      <Button
                        onClick={() => router.push(`/lead/${visit?.id}`)}
                        disabled={!canViewDetails}
                        className="w-full mt-4 bg-brand-green hover:bg-brand-green/90 text-white shadow-md py-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {t.map.viewDetails}
                      </Button>
                      {!canViewDetails && blockedReason && (
                        <p className="text-xs text-on-surface-variant text-center mt-1">
                          {blockedReason}
                        </p>
                      )}
                    </>
                  );
                })()}

              <Button
                variant="outline"
                onClick={onClose}
                className="w-full mt-3"
              >
                {t.common.close}
              </Button>
            </>
          )}

          {canVisit && parcel.status === "CUSTOMER" && !hasPriorProjects && (
            <Button variant="outline" onClick={onClose} className="w-full">
              {t.common.close}
            </Button>
          )}
        </div>
      </div>

      <CreateLeadModal
        isOpen={showLeadModal}
        onClose={() => setShowLeadModal(false)}
        onSuccess={() => {
          setShowLeadModal(false);
          onClose();
        }}
        initialAddress={parcel.address}
        initialOwnerName={parcel.ownerName}
      />
    </>
  );
}

function StatusBadge({
  status,
  stageLabel,
}: {
  status: string;
  stageLabel?: string;
}) {
  const { t } = useLocale();
  const colors = {
    AVAILABLE: "bg-error/10 text-error",
    LEAD: "bg-secondary-container/20 text-secondary",
    CUSTOMER: "bg-primary/10 text-primary",
  };

  const labels = {
    AVAILABLE: t.map.available,
    LEAD: stageLabel || t.map.lead,
    CUSTOMER: t.map.customer,
  };

  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
        colors[status as keyof typeof colors]
      }`}
    >
      {labels[status as keyof typeof labels]}
    </span>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-xl border border-glass-border bg-white/40 dark:bg-black/20 flex flex-col gap-1">
      <span className="text-on-surface-variant text-[10px] uppercase tracking-wider">
        {label}
      </span>
      <span className="text-on-surface font-semibold text-sm">{value}</span>
    </div>
  );
}

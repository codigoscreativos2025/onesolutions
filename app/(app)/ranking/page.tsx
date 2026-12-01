"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useLocale } from "@/lib/locale-context";

interface RankingItem {
  id: number;
  name: string;
  role: string;
  phone: string | null;
  projectsClosed?: number;
  leadsCreated?: number;
  appointmentsScheduled?: number;
  doors?: number;
  badgeCount?: number;
  badges?: { icon: string; name: string }[];
}

function getMedal(rank: number) {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return null;
}

function splitName(fullName: string): [string, string] {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return [fullName, ""];
  return [parts[0], parts.slice(1).join(" ")];
}

type TabType = "setters" | "closers" | "trainees";

export default function RankingPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { t } = useLocale();
  const [data, setData] = useState<RankingItem[] | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("closers");
  const [loading, setLoading] = useState(true);
  const [defaultTabSet, setDefaultTabSet] = useState(false);
  const [period, setPeriod] = useState<"day" | "week" | "month" | "quarter" | "custom">("quarter");
  const [startDate, setStartDate] = useState(() => {
    const todayNY = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return `${todayNY.slice(0, 7)}-01`;
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  });

  const role = session?.user?.role;

  useEffect(() => {
    if (role === "PARTNER") {
      router.push("/leads");
      return;
    }
  }, [role, router]);

  useEffect(() => {
    if (!defaultTabSet && session?.user?.role) {
      if (session.user.role === "SETTER_JR") {
        setActiveTab("setters");
      } else if (session.user.role === "CLOSER") {
        setActiveTab("closers");
      } else if (session.user.role === "SETTER" || session.user.role === "TRAINEE") {
        setActiveTab("trainees");
      }
      setDefaultTabSet(true);
    }
  }, [session, defaultTabSet]);

  const fetchData = useCallback(
    async (type: TabType) => {
      setLoading(true);
      try {
        let url = `/api/ranking?type=${type}&period=${period}&_t=${Date.now()}`;
        if (period === "custom") {
          url += `&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
        }
        const res = await fetch(url, { cache: "no-store" });
        const json = await res.json();
        setData(json);
      } finally {
        setLoading(false);
      }
    },
    [period, startDate, endDate],
  );

  useEffect(() => {
    if (role === "PARTNER") return;
    fetchData(activeTab);
  }, [activeTab, fetchData, role, period, startDate, endDate]);

  useEffect(() => {
    if (role === "PARTNER") return;
    const interval = setInterval(() => {
      fetchData(activeTab);
    }, 15000);
    return () => clearInterval(interval);
  }, [activeTab, fetchData, role]);

  useEffect(() => {
    if (role === "PARTNER") return;
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchData(activeTab);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [activeTab, fetchData, role]);

  const userId = session?.user?.id ? parseInt(session.user.id) : null;

  return (
    <div className="pt-4 pb-28 space-y-4">
      <div className="bg-[#1d1d1b] border-2 border-[#f48221] rounded-lg shadow-[0_10px_30px_rgba(244,130,33,0.15)] relative overflow-y-auto overflow-x-hidden max-h-[calc(100vh-140px)] custom-scrollbar">
        <div
          className="absolute top-[120px] left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none select-none z-0"
          style={{ opacity: 0.12 }}
        >
          <div
            style={{
              background:
                "radial-gradient(circle, rgba(255,255,255,0.08) 0%, transparent 70%)",
              width: "50vw",
              height: "50vw",
              maxWidth: "500px",
              maxHeight: "500px",
              position: "absolute",
            }}
          />
          <svg
            viewBox="0 0 300 400"
            xmlns="http://www.w3.org/2000/svg"
            style={{ width: "35vw", maxWidth: "400px" }}
          >
            <polygon
              points="30,100 150,30 270,100 270,120 150,50 30,120"
              fill="#f48221"
            />
            <polygon points="210,115 235,95 255,115 230,135" fill="#1d1d1b" />
            <circle
              cx="150"
              cy="180"
              r="65"
              fill="none"
              stroke="#ddd"
              strokeWidth="18"
            />
            <text
              x="150"
              y="228"
              fontFamily="Arial,sans-serif"
              fontWeight="900"
              fontSize="130"
              textAnchor="middle"
              fill="#ddd"
            >
              S
            </text>
            <g fill="#f48221">
              <text
                x="150"
                y="325"
                fontFamily="Arial Black,Impact,sans-serif"
                fontWeight="900"
                fontSize="95"
                textAnchor="middle"
                letterSpacing="1"
              >
                ONE
              </text>
              <rect x="73" y="240" width="6" height="90" fill="#1d1d1b" />
              <rect
                x="135"
                y="240"
                width="6"
                height="90"
                fill="#1d1d1b"
                transform="skewX(-25)"
              />
              <rect x="228" y="240" width="8" height="90" fill="#1d1d1b" />
            </g>
            <text
              x="150"
              y="375"
              fontFamily="Arial,sans-serif"
              fontWeight="900"
              fontSize="36"
              textAnchor="middle"
              fill="#ddd"
              letterSpacing="2"
            >
              SOLUTIONS
            </text>
          </svg>
        </div>

        <div className="relative z-20">
          <div className="sticky top-0 z-40 bg-[#1d1d1b]">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#333]">
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setActiveTab("setters")}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                    activeTab === "setters"
                      ? "bg-[#f48221] text-[#1d1d1b]"
                      : "text-[#aaaaaa] hover:text-white",
                  )}
                >
                  {t.ranking?.setters || "Setters"}
                </button>
                <button
                  onClick={() => setActiveTab("closers")}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                    activeTab === "closers"
                      ? "bg-[#f48221] text-[#1d1d1b]"
                      : "text-[#aaaaaa] hover:text-white",
                  )}
                >
                  {t.ranking?.closers || "Closers"}
                </button>
                <button
                  onClick={() => setActiveTab("trainees")}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                    activeTab === "trainees"
                      ? "bg-[#f48221] text-[#1d1d1b]"
                      : "text-[#aaaaaa] hover:text-white",
                  )}
                >
                  {t.ranking?.trainees || "Trainees"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-[#333]">
              {(["day", "week", "month", "quarter", "custom"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                    period === p
                      ? "bg-[#f48221] text-[#1d1d1b]"
                      : "text-[#aaaaaa] hover:text-white border border-[#444]",
                  )}
                >
                  {p === "day"
                    ? t.ranking.today
                    : p === "week"
                      ? t.ranking.thisWeek
                      : p === "month"
                        ? t.ranking.thisMonth
                        : p === "quarter"
                          ? (t.ranking.thisQuarter || "Este Trimestre")
                          : (t.ranking.custom || "Personalizado")}
                </button>
              ))}

              {period === "custom" && (
                <div className="flex flex-wrap items-center gap-2 py-1">
                  <div className="flex items-center gap-1 text-xs text-[#aaaaaa]">
                    <span>{t.ranking.startDate || "Desde"}:</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-[#2a2a28] text-white border border-[#444] rounded px-2 py-0.5 text-xs outline-none focus:border-[#f48221]"
                    />
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#aaaaaa]">
                    <span>{t.ranking.endDate || "Hasta"}:</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-[#2a2a28] text-white border border-[#444] rounded px-2 py-0.5 text-xs outline-none focus:border-[#f48221]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {loading && (
            <div className="flex items-center justify-center h-48">
              <div className="w-6 h-6 border-2 border-[#f48221] border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {!loading && data !== null && data.length === 0 && (
            <div className="flex items-center justify-center h-32 text-[#aaaaaa] text-sm">
              {t.ranking.noData}
            </div>
          )}

          {!loading &&
            data !== null &&
            data.map((item, index) => {
              const rank = index + 1;
              const medal = getMedal(rank);
              const isTop3 = rank <= 3;
              const [firstName, lastName] = splitName(item.name);
              const isCurrentUser = userId !== null && item.id === userId;

              let rankBg = "";
              if (rank === 1) rankBg = "border-l-4";
              else if (rank === 2) rankBg = "border-l-4";
              else if (rank === 3) rankBg = "border-l-4";
              const rankBorder =
                rank === 1
                  ? "#EFBF04"
                  : rank === 2
                    ? "#C4C4C4"
                    : rank === 3
                      ? "#CE8946"
                      : undefined;
              const rankBgInline =
                rank === 1
                  ? "#EFBF04"
                  : rank === 2
                    ? "#C4C4C4"
                    : rank === 3
                      ? "#CE8946"
                      : undefined;

              return (
                <Link
                  key={item.id}
                  href={`/profile/${item.id}`}
                  className={cn(
                    "flex items-stretch border-b border-[#333] last:border-b-0 transition-colors",
                    "hover:bg-[#2a2a28]",
                    isTop3 ? rankBg : "bg-transparent",
                    isCurrentUser &&
                      !isTop3 &&
                      "bg-[#2a2a28] border-l-2 border-l-[#f48221]",
                  )}
                  style={
                    isTop3
                      ? {
                          background: `linear-gradient(to right, ${rankBgInline || "#EFBF04"} 0%, transparent 85%)`,
                          borderLeftColor: rankBorder,
                        }
                      : undefined
                  }
                >
                  <div className="w-[60px] flex items-center justify-center flex-shrink-0">
                    {isTop3 ? (
                      <span className="text-2xl">{medal}</span>
                    ) : (
                      <span className="text-[38px] font-black italic text-[#f48221]">
                        {rank}
                      </span>
                    )}
                  </div>

                  {!isTop3 && (
                    <div className="w-[70px] flex items-center justify-center flex-shrink-0">
                      <div className="w-[46px] h-[46px] bg-[#555] border-2 border-[#f48221] rounded-full flex items-center justify-center overflow-hidden">
                        <svg
                          viewBox="0 0 24 24"
                          className="w-6 h-6 fill-[#ccc]"
                        >
                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                        </svg>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col justify-center px-[15px] py-[10px] flex-1 min-w-0">
                    <span className="text-[13px] font-normal text-white uppercase tracking-[1px] italic leading-tight">
                      {firstName}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[22px] font-black text-white uppercase tracking-[0.5px] leading-tight max-sm:text-[16px]">
                        {lastName || firstName}
                      </span>
                      {item.badgeCount != null && item.badgeCount > 0 && (
                        <span className="text-xs bg-[#f48221]/20 text-[#f48221] px-1.5 py-0.5 rounded-full font-semibold">
                          {item.badgeCount}{" "}
                          {item.badgeCount === 1
                            ? t.ranking.badge
                            : t.ranking.badges}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-stretch flex-shrink-0 ml-auto">
                    {activeTab === "setters" && (
                      <>
                        <div className="w-[65px] max-sm:w-[50px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[10px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Puertas</span>
                          <span className="text-base sm:text-lg font-bold text-white leading-none">
                            {item.doors || 0}
                          </span>
                        </div>
                        <div className="w-[65px] max-sm:w-[50px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[10px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Leads</span>
                          <span className="text-base sm:text-lg font-bold text-white leading-none">
                            {item.leadsCreated || 0}
                          </span>
                        </div>
                        <div className="w-[65px] max-sm:w-[50px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[10px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Citas</span>
                          <span className="text-base sm:text-lg font-bold text-[#f48221] leading-none">
                            {item.appointmentsScheduled || 0}
                          </span>
                        </div>
                      </>
                    )}

                    {activeTab === "closers" && (
                      <>
                        <div className="w-[65px] max-sm:w-[50px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[10px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Puertas</span>
                          <span className="text-base sm:text-lg font-bold text-white leading-none">
                            {item.doors || 0}
                          </span>
                        </div>
                        <div className="w-[65px] max-sm:w-[50px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[10px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Leads</span>
                          <span className="text-base sm:text-lg font-bold text-white leading-none">
                            {item.leadsCreated || 0}
                          </span>
                        </div>
                        <div className="w-[75px] max-sm:w-[60px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[10px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Cerrados</span>
                          <span className="text-base sm:text-lg font-bold text-[#f48221] leading-none">
                            {item.projectsClosed || 0}
                          </span>
                        </div>
                      </>
                    )}

                    {activeTab === "trainees" && (
                      <>
                        <div className="w-[55px] max-sm:w-[42px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[9px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Puertas</span>
                          <span className="text-sm sm:text-base font-bold text-white leading-none">
                            {item.doors || 0}
                          </span>
                        </div>
                        <div className="w-[55px] max-sm:w-[42px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[9px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Leads</span>
                          <span className="text-sm sm:text-base font-bold text-white leading-none">
                            {item.leadsCreated || 0}
                          </span>
                        </div>
                        <div className="w-[55px] max-sm:w-[42px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[9px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Citas</span>
                          <span className="text-sm sm:text-base font-bold text-white leading-none">
                            {item.appointmentsScheduled || 0}
                          </span>
                        </div>
                        <div className="w-[65px] max-sm:w-[50px] flex flex-col items-center justify-center border-l border-[#333] px-1 py-2">
                          <span className="text-[9px] uppercase text-[#aaaaaa] mb-1 leading-none text-center">Cerrados</span>
                          <span className="text-sm sm:text-base font-bold text-[#f48221] leading-none">
                            {item.projectsClosed || 0}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </Link>
              );
            })}
        </div>
      </div>
    </div>
  );
}

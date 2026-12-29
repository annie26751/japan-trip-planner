"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import TripView from "@/components/TripView";
import { findTrip, putTrip, removeTrip } from "@/lib/store";
import type { Trip } from "@/lib/trip";

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);

  useEffect(() => {
    const saved = findTrip(id);
    if (saved) setTrip(saved);
    else router.replace("/");
  }, [id, router]);

  if (!trip) return null;
  return (
    <TripView trip={trip} onChange={(next) => { setTrip(next); putTrip(next); }}
      onRemove={() => { removeTrip(trip.id); router.replace("/"); }} />
  );
}

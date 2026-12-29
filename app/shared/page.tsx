"use client";

import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Empty } from "@/components/Panel";
import TripView from "@/components/TripView";
import { putTrip, readShare } from "@/lib/store";
import { formatRange, type Trip } from "@/lib/trip";

export default function SharedPage() {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null | undefined>();

  useEffect(() => {
    const read = () => readShare(location.hash).then(setTrip);
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  if (trip === undefined) return null;
  if (!trip)
    return (
      <main className="home">
        <Empty icon={<CircleAlert />} title="일정을 열 수 없어요">링크가 잘렸을 수 있어요.<br />보낸 사람에게 다시 받아 주세요.</Empty>
        <div className="bottom"><Link className="button" href="/">내 여행으로</Link></div>
      </main>
    );

  function copy() {
    const mine = { ...trip!, id: crypto.randomUUID() };
    putTrip(mine);
    router.push(`/trip/${mine.id}`);
  }

  return (
    <TripView trip={trip} subtitle={`공유받은 일정 · ${formatRange(trip.start, trip.end)}`} footer={
      <>
        <div><strong>마음에 드시나요?</strong><span className="sub">복사하면 고칠 수 있어요</span></div>
        <button className="button" onClick={copy}>내 여행으로 복사</button>
      </>
    } />
  );
}

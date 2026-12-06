import Link from "next/link";

export default function TabNotFound() {
  return (
    <div className="fatal card">
      <p className="code">fatal: not a branch: that tab does not exist</p>
      <p>
        <Link href="/">Back home</Link>
      </p>
    </div>
  );
}

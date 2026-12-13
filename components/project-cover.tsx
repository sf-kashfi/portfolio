import Image, { type StaticImageData } from "next/image";
import type { Project } from "@/lib/portfolio-data";
import workspace from "../public/images/projects/wd/Screenshot 2026-07-29 090511.png";
import analysis from "../public/images/projects/oms/technical-analysis.png";
import watch from "../public/images/projects/oms/market-watch.png";
import dashboard from "../public/images/projects/attom/Dashboard -1.jpg";
import funds from "../public/images/projects/attom/Investo PWA.png";
import deposits from "../public/images/projects/pwa/deposit-services.png";
import services from "../public/images/projects/pwa/service-home.png";
import transfer from "../public/images/projects/pwa/wallet-account-transfer.png";
import styles from "./project-cover.module.css";

type DetailProps = {
  source: StaticImageData;
  className: string;
  sizes: string;
  // Source pixel coordinates keep each crop independent of the card size.
  crop: [left: number, top: number, width: number, height: number];
};

function Detail({ source, className, sizes, crop }: DetailProps) {
  const [x, y, width, height] = crop;
  return (
    <span className={`${styles.panel} ${className}`} style={{ aspectRatio: `${width} / ${height}` }}>
      <Image
        src={source}
        sizes={sizes}
        alt=""
        draggable={false}
        style={{
          width: `${100 * source.width / width}%`,
          left: `${-100 * x / width}%`,
          top: `${-100 * y / height}%`,
        }}
      />
    </span>
  );
}

function Phone({ source, className }: { source: StaticImageData; className: string }) {
  return (
    <span className={`${styles.phone} ${className}`}>
      <Image src={source} alt="" draggable={false} sizes="110px" />
    </span>
  );
}

export function ProjectCover({ project }: { project: Project }) {
  switch (project.slug) {
    case "enterprise-workspace":
      return (
        <span className={`${styles.stage} ${styles.desk}`}>
          <Detail source={workspace} className={styles.meeting} crop={[50, 33, 652, 386]} sizes="900px" />
          <Detail source={workspace} className={styles.calendar} crop={[742, 46, 334, 393]} sizes="900px" />
          <Detail source={workspace} className={styles.metrics} crop={[1134, 336, 701, 414]} sizes="900px" />
        </span>
      );
    case "order-management":
      return (
        <span className={`${styles.stage} ${styles.trading}`}>
          <Detail source={analysis} className={styles.chart} crop={[16, 210, 1350, 608]} sizes="(max-width: 639px) 90vw, 580px" />
          <Detail source={watch} className={styles.watch} crop={[1328, 226, 432, 291]} sizes="(max-width: 639px) 135vw, 740px" />
        </span>
      );
    case "atom-investor":
      return (
        <span className={`${styles.stage} ${styles.investor}`}>
          <Detail source={dashboard} className={styles.dashboard} crop={[0, 0, 1440, 914]} sizes="(max-width: 639px) 72vw, 360px" />
          <Phone source={funds} className={styles.funds} />
        </span>
      );
    case "omid-bank":
      return (
        <span className={`${styles.stage} ${styles.bank}`}>
          <Phone source={deposits} className={styles.deposits} />
          <Phone source={transfer} className={styles.transfer} />
          <Phone source={services} className={styles.services} />
        </span>
      );
    default:
      return <Image src={project.images![0].src} alt="" fill sizes="(max-width: 639px) 90vw, 580px" className="object-contain" />;
  }
}

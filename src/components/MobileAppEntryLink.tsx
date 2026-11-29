import { TbDeviceMobileDown } from 'react-icons/tb';
import { Link } from '@/lib/navigation';
import styles from './MobileAppEntryLink.module.css';

export default function MobileAppEntryLink() {
  return (
    <Link className={styles.link} to="/download" aria-label="앱 이용 안내" title="앱 이용 안내">
      <TbDeviceMobileDown aria-hidden="true" size={19} strokeWidth={1.8} />
    </Link>
  );
}

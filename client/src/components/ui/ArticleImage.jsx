// Image d'article avec repli (icône) si absente ou en erreur
import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { t } from '../../texts';
import { assetUrl } from '../../lib/api';

export default function ArticleImage({ src, alt = '', className, style, ...rest }) {
  const [broken, setBroken] = useState(false);
  const url = assetUrl(src);
  if (!url || broken) {
    return (
      <div className={`img-fallback ${className || ''}`} style={style} role="img" aria-label={alt || t('article.noPhoto')}>
        <ImageOff size={28} />
      </div>
    );
  }
  return <img src={url} alt={alt} className={className} style={style} loading="lazy" onError={() => setBroken(true)} {...rest} />;
}

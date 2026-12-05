import { Helmet } from 'react-helmet-async'
import { localBusinessJsonLd } from '../lib/localBusiness'

export { localBusinessJsonLd }

function LocalBusinessSchema() {
  const alreadyInDocument =
    typeof document !== 'undefined' &&
    Boolean(document.getElementById('local-business-jsonld'))

  if (alreadyInDocument) return null

  return (
    <Helmet>
      <script id="local-business-jsonld" type="application/ld+json">
        {JSON.stringify(localBusinessJsonLd())}
      </script>
    </Helmet>
  )
}

export default LocalBusinessSchema

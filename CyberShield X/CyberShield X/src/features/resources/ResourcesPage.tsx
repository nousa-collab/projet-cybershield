import { useState } from 'react'
import {
  Boxes,
  Database,
  KeyRound,
  LockKeyhole,
  Search,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useCollection } from '../../hooks/useData'
import {
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  SearchInput,
} from '../../components/ui/Primitives'
import { shortId } from '../../utils/format'
import { CyberSkeleton } from '../../components/animations/Motion'

export default function ResourcesPage() {
  const query = useCollection('inventory'),
    [search, setSearch] = useState(''),
    [tab, setTab] = useState('accounts')
  const accounts =
    query.data?.accounts.filter((a) =>
      `${a.name} ${a.email} ${a.id}`.toLowerCase().includes(search.toLowerCase()),
    ) ?? []
  const assets =
    query.data?.assets.filter((a) =>
      `${a.name} ${a.resource} ${a.id}`.toLowerCase().includes(search.toLowerCase()),
    ) ?? []
  const ips = query.data?.blockedIps.filter((ip) => ip.includes(search)) ?? []
  return (
    <div>
      <PageHeader
        title="Security resources"
        description="The fictional enterprise, its protected resources and confirmed response states."
        actions={
          <Badge tone="accent">
            <Boxes size={13} />
            VIRTUAL ENTERPRISE INVENTORY
          </Badge>
        }
      />
      <div className="resource-summary-grid">
        {[
          {
            label: 'Monitored accounts',
            value: query.data?.accounts.length,
            icon: Users,
            tone: 'accent',
          },
          {
            label: 'Privileged accounts',
            value: query.data?.accounts.filter((a) => a.privileged).length,
            icon: KeyRound,
            tone: 'purple',
          },
          {
            label: 'Protected assets',
            value: query.data?.assets.length,
            icon: Server,
            tone: 'accent',
          },
          {
            label: 'Suspended accounts',
            value: query.data?.accounts.filter((a) => !a.enabled).length,
            icon: LockKeyhole,
            tone: 'green',
          },
        ].map((item) => (
          <div className={`resource-summary summary-${item.tone}`} key={item.label}>
            <item.icon size={20} />
            <strong>{item.value ?? '—'}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <Panel>
        <div className="resource-toolbar">
          <div className="page-tabs" role="tablist" aria-label="Inventory category">
            {[
              { id: 'accounts', label: 'Monitored accounts', icon: Users },
              { id: 'assets', label: 'Protected assets', icon: Database },
              { id: 'ips', label: 'Blocked IPs', icon: ShieldCheck },
            ].map((item) => (
              <button
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                <item.icon size={15} />
                {item.label}
              </button>
            ))}
          </div>
          <SearchInput
            label="Search resources"
            value={search}
            onChange={setSearch}
            placeholder="Search inventory…"
          />
        </div>
        {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
        {query.isPending ? (
          <CyberSkeleton rows={7} />
        ) : (
          !query.error && (
            <>
              {tab === 'accounts' ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>MONITORED ACCOUNT</th>
                        <th>IDENTIFIER</th>
                        <th>PRIVILEGE</th>
                        <th>CONFIRMED STATE</th>
                        <th>RESOURCE VERSION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map((account) => (
                        <tr key={account.id}>
                          <td>
                            <span className="account-name">
                              <span
                                className={`account-avatar ${account.privileged ? 'privileged' : ''}`}
                              >
                                <Users size={16} />
                              </span>
                              <span>
                                {account.name}
                                <small>{account.email}</small>
                              </span>
                            </span>
                          </td>
                          <td className="mono muted">{shortId(account.id)}</td>
                          <td>
                            <Badge tone={account.privileged ? 'purple' : 'muted'}>
                              {account.privileged ? 'Privileged' : 'Standard'}
                            </Badge>
                          </td>
                          <td>
                            <Badge tone={account.enabled ? 'muted' : 'green'} dot>
                              {account.enabled ? 'Enabled' : 'Confirmed suspended'}
                            </Badge>
                          </td>
                          <td className="mono">v{account.version}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : tab === 'assets' ? (
                <div className="asset-grid">
                  {assets.map((asset) => (
                    <div className="asset-card" key={asset.id}>
                      <span className="asset-icon">
                        <Server size={23} />
                      </span>
                      <Badge
                        tone={
                          asset.criticality === 'CRITICAL'
                            ? 'critical'
                            : asset.criticality === 'HIGH'
                              ? 'high'
                              : 'muted'
                        }
                      >
                        {asset.criticality}
                      </Badge>
                      <h3>{asset.name}</h3>
                      <code>{asset.resource}</code>
                      <div>
                        <span className="mono muted">{shortId(asset.id)}</span>
                        <Badge tone={asset.sensitive ? 'purple' : 'muted'}>
                          {asset.sensitive ? 'Sensitive' : 'Standard resource'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : ips.length ? (
                <div className="blocked-ip-list">
                  {ips.map((ip) => (
                    <div key={ip}>
                      <ShieldCheck size={18} />
                      <code>{ip}</code>
                      <Badge tone="green">Confirmed blocked</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No confirmed blocked IPs"
                  description="IP addresses appear here only after a response has a confirmed successful result."
                />
              )}
              {((tab === 'accounts' && !accounts.length) ||
                (tab === 'assets' && !assets.length)) && (
                <EmptyState title="No resources match" description="Try a different search term." />
              )}
            </>
          )
        )}
      </Panel>
      <div className="notice section-margin">
        <Search size={16} />
        <span>
          Platform users are separate from these monitored identities. Resource state changes are
          performed through the incident response workflow.
        </span>
      </div>
    </div>
  )
}

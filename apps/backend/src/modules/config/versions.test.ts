import {describe, it} from 'node:test'
import assert from 'node:assert/strict'

import {
	AVAILABLE_BITCOIN_CORE_VERSIONS,
	DEFAULT_SELECTED_VERSION,
	DefaultValuesForVersion,
	LATEST_VERSIONS,
	NODE_RELEASES,
	VERSION_CHOICES,
	WITHDRAWN_PINNED_VERSIONS,
	normalizeSelectedVersion,
	resolveVersion,
	settingsMetadata,
	schemaForVersion,
	type NodeImplementation,
	type SelectedVersion,
} from '#settings'

const IMPLEMENTATIONS = ['zebra', 'zakura'] as const satisfies readonly NodeImplementation[]

describe('node version choices', () => {
	for (const impl of IMPLEMENTATIONS) {
		it(`${impl}: offers Latest plus a pinned preset exactly one release behind when still supported`, () => {
			const [latest, previous] = NODE_RELEASES[impl]
			assert.ok(VERSION_CHOICES.includes(LATEST_VERSIONS[impl]))
			const offersPinned = (VERSION_CHOICES as readonly string[]).includes(previous)
			assert.ok(offersPinned, `${impl} rollback preset ${previous} is selectable`)
			for (const withdrawn of WITHDRAWN_PINNED_VERSIONS) {
				assert.ok(
					!(VERSION_CHOICES as readonly string[]).includes(withdrawn),
					`${withdrawn} must not appear in Settings`,
				)
			}
			assert.ok(!(VERSION_CHOICES as readonly string[]).includes(latest), 'latest release is only reachable via Latest')
			assert.equal(resolveVersion(LATEST_VERSIONS[impl]), latest)
			if (offersPinned) assert.equal(resolveVersion(previous as SelectedVersion), previous)
		})
	}

	it('labels every dropdown entry from the release list', () => {
		const labels = settingsMetadata.version.options.map((o) => o.label)
		assert.deepEqual(labels, [
			'Latest (Zebra 8.0.1)',
			'Zebra 8.0.0',
			'Latest (Zakura 1.11.1)',
			'Zakura 1.11.0',
		])
	})

	it('defaults to Latest Zebra', () => {
		assert.equal(DEFAULT_SELECTED_VERSION, LATEST_VERSIONS.zebra)
		assert.equal(settingsMetadata.version.default, LATEST_VERSIONS.zebra)
	})
})

describe('normalizeSelectedVersion', () => {
	it('keeps valid choices', () => {
		for (const choice of VERSION_CHOICES) assert.equal(normalizeSelectedVersion(choice), choice)
	})

	it('maps the legacy bare "latest" to Latest Zebra', () => {
		assert.equal(normalizeSelectedVersion('latest'), LATEST_VERSIONS.zebra)
	})

	it('moves a pinned release that is no longer shipped to that implementation’s Latest', () => {
		assert.equal(normalizeSelectedVersion('zakura-v1.2.0'), LATEST_VERSIONS.zakura)
		assert.equal(normalizeSelectedVersion('zebra-v8.0.1'), LATEST_VERSIONS.zebra)
		assert.equal(normalizeSelectedVersion('zebra-v5.0.0'), LATEST_VERSIONS.zebra)
	})

	it('migrates withdrawn pinned presets to that implementation’s Latest', () => {
		assert.equal(normalizeSelectedVersion('zakura-v1.10.2'), LATEST_VERSIONS.zakura)
	})

	it('keeps withdrawn migrations working after a subsequent node release bump', () => {
		assert.equal(NODE_RELEASES.zakura[0], 'zakura-v1.11.1')
		assert.ok(!(NODE_RELEASES.zakura as readonly string[]).includes('zakura-v1.10.2'))
		for (const withdrawn of WITHDRAWN_PINNED_VERSIONS) {
			assert.ok(!(AVAILABLE_BITCOIN_CORE_VERSIONS as readonly string[]).includes(withdrawn as never))
			assert.equal(normalizeSelectedVersion(withdrawn), LATEST_VERSIONS.zakura)
		}
		assert.equal(resolveVersion(LATEST_VERSIONS.zakura), 'zakura-v1.11.1')
		assert.equal(normalizeSelectedVersion('zakura-v1.11.0'), 'zakura-v1.11.0')
	})

	it('falls back to the default for unknown or missing values', () => {
		assert.equal(normalizeSelectedVersion(undefined), DEFAULT_SELECTED_VERSION)
		assert.equal(normalizeSelectedVersion(42), DEFAULT_SELECTED_VERSION)
		assert.equal(normalizeSelectedVersion('bitcoind'), DEFAULT_SELECTED_VERSION)
	})
})

describe('schemaForVersion', () => {
	it('accepts every selectable version', () => {
		for (const choice of VERSION_CHOICES) {
			const defaults = DefaultValuesForVersion(resolveVersion(choice))
			assert.doesNotThrow(() => schemaForVersion(choice).parse({...defaults, version: choice}))
		}
	})

	it('rejects a version string that is not selectable', () => {
		const defaults = DefaultValuesForVersion(resolveVersion(LATEST_VERSIONS.zebra))
		assert.throws(() => schemaForVersion(LATEST_VERSIONS.zebra).parse({...defaults, version: 'zebra-v8.0.1'}))
	})
})

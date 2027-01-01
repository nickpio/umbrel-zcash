import {describe, it} from 'node:test'
import assert from 'node:assert/strict'

import {
	AVAILABLE_BITCOIN_CORE_VERSIONS,
	NODE_RELEASES,
	VERSION_CHOICES,
	WITHDRAWN_PINNED_VERSIONS,
	filterMetadataForVersion,
	normalizeSelectedVersion,
	settingsMetadata,
	settingsMetadataForVersion,
	type VersionedOption,
} from './settings.meta.ts'

const [FIRST, SECOND] = AVAILABLE_BITCOIN_CORE_VERSIONS

const base = {
	tab: 'advanced',
	kind: 'toggle',
	label: 'Test',
	bitcoinLabel: 'test',
	description: '',
	default: true,
} satisfies VersionedOption

describe('filterMetadataForVersion', () => {
	it('shows an option from the version it was introduced in onwards', () => {
		const options = {added: {...base, introducedIn: SECOND}}

		assert.deepEqual(Object.keys(filterMetadataForVersion(options, FIRST)), [])
		assert.deepEqual(Object.keys(filterMetadataForVersion(options, SECOND)), ['added'])
	})

	it('keeps an option introduced in the first version for every later version', () => {
		const options = {legacy: {...base, introducedIn: FIRST}}

		for (const version of AVAILABLE_BITCOIN_CORE_VERSIONS) {
			assert.deepEqual(Object.keys(filterMetadataForVersion(options, version)), ['legacy'], version)
		}
	})

	it('hides an option from the version it was removed in onwards', () => {
		const options = {gone: {...base, removedIn: SECOND}}

		assert.deepEqual(Object.keys(filterMetadataForVersion(options, FIRST)), ['gone'])
		assert.deepEqual(Object.keys(filterMetadataForVersion(options, SECOND)), [])
	})

	it('handles introducedIn and removedIn together', () => {
		const options = {window: {...base, introducedIn: FIRST, removedIn: SECOND}}

		assert.deepEqual(Object.keys(filterMetadataForVersion(options, FIRST)), ['window'])
		assert.deepEqual(Object.keys(filterMetadataForVersion(options, SECOND)), [])
	})

	it('strips the version-gating fields and applies overrides', () => {
		const options = {
			opt: {...base, introducedIn: FIRST, versionOverrides: {[SECOND]: {default: false}}},
		}

		assert.deepEqual(filterMetadataForVersion(options, FIRST)['opt'], base)
		assert.deepEqual(filterMetadataForVersion(options, SECOND)['opt'], {...base, default: false})
	})
})

describe('WITHDRAWN_PINNED_VERSIONS', () => {
	it('stays valid when entries are no longer bundled in NODE_RELEASES', () => {
		for (const withdrawn of WITHDRAWN_PINNED_VERSIONS) {
			assert.ok(!(NODE_RELEASES.zakura as readonly string[]).includes(withdrawn))
			assert.ok(!(NODE_RELEASES.zebra as readonly string[]).includes(withdrawn))
			assert.ok(!(AVAILABLE_BITCOIN_CORE_VERSIONS as readonly string[]).includes(withdrawn as never))
			assert.ok(!(VERSION_CHOICES as readonly string[]).includes(withdrawn as never))
		}
	})

	it('migrates saved withdrawn pins to Zakura Latest', () => {
		assert.equal(normalizeSelectedVersion('zakura-v1.10.2'), 'zakura-latest')
	})
})

describe('settingsMetadataForVersion', () => {
	it('exposes every current option for every supported version', () => {
		for (const version of AVAILABLE_BITCOIN_CORE_VERSIONS) {
			assert.deepEqual(Object.keys(settingsMetadataForVersion(version)), Object.keys(settingsMetadata), version)
		}
	})
})

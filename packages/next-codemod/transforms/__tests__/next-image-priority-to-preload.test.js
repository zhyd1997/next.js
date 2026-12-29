/* global jest */
jest.autoMockOff()
const defineTest = require('jscodeshift/dist/testUtils').defineTest
const { readdirSync } = require('fs')
const { join } = require('path')

const fixtureDir = 'next-image-priority-to-preload'
const fixtureDirPath = join(__dirname, '..', '__testfixtures__', fixtureDir)
const fixtures = readdirSync(fixtureDirPath).filter((file) =>
  /\.input\.(tsx|ts|jsx|js)$/.test(file)
)

for (const file of fixtures) {
  const match = /^(.*)\.input\.(tsx|ts|jsx|js)$/.exec(file)
  if (!match) {
    continue
  }
  const [, fixture, ext] = match
  const parser = ext === 'ts' ? 'ts' : 'tsx'
  const prefix = `${fixtureDir}/${fixture}`
  defineTest(__dirname, fixtureDir, null, prefix, { parser })
}

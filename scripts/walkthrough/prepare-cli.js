const { prepareSite } = require('./prepare')

prepareSite({ skip: process.env.WALKTHROUGHS === 'none' }).catch((error) => {
  console.error('The walkthroughs site could not be prepared', error)
  process.exit(1)
})

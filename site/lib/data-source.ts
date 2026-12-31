/** One build reads every file from the same data commit, so pages never mix two collections. */
export const DATA_ROOT=`https://raw.githubusercontent.com/bemorebb66-stack/movent-data/${process.env.MOVENT_DATA_REF||"main"}/`;

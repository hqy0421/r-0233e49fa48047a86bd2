const run = (text, style = 'plain') => ({ text, style })
const essay = (id, title, tag, runs, tone = 'slate') => ({
  id, title, tag, kind: 'essay', runs, tone, stamp: '初校'
})
const stationRows = [
  ['north', '北口', '07:20', '1.24', '涨潮', '护岸内沿', '日间连续观测，水面平稳'],
  ['pier', '旧栈桥', '07:32', '1.41', '涨潮', '第三个桥墩', '复测时保留两位小数'],
  ['reed', '芦苇湾', '08:02', '1.36', '平潮', '样带南端', '近岸测斜，原始读数须连同采样方法抄录'],
  ['quay', '东码头', '08:17', '1.58', '涨潮', '标尺下缘', '现场笔记有一处补充'],
  ['bend', '回水弯', '08:43', '1.09', '落潮', '内湾滩面', '记录回水线变化']
]
const stationTable = {
  columns: [
    { id: 'station', title: '站位' },
    { id: 'time', title: '记录时刻' },
    { id: 'height', title: '水位（米）', numeric: true },
    { id: 'phase', title: '阶段' },
    { id: 'spot', title: '观测基准' },
    { id: 'note', title: '抄录备注' }
  ],
  rows: stationRows.map(([id, station, time, height, phase, spot, note]) =>
    ({ id, cells: { station, time, height, phase, spot, note } }))
}
const postcard = {
  ...essay('mud-mark', '泥面印记', 'field', [
    run('泥面印记与标尺位置须一同核对，可根据样窗辨认湿泥与干泥的交界。')
  ], 'brass'),
  kind: 'specimen',
  specimen: {
    credit: '潮线工作组绘制',
    code: 'MUD-03',
    description: '三道斜线依次对应泥面上沿、复测边界和照片取景基准。'
  }
}
const charts = {
  ...essay('stations', '站位观测表', 'figures', [
    run('抄录时需保留站名、记录时刻和测量精度，先核对观测时的潮段。')
  ], 'indigo'),
  kind: 'table',
  table: stationTable
}
const fold = {
  ...essay('equipment', '仪器核校页', 'field', [
    run('仪器核校过程保留温度记录、使用人交接和空白校准。')
  ]),
  kind: 'fold',
  fold: {
    expanded: false,
    rows: [
      { caption: '午前复测', value: '核校开始前已调整标尺零点。' },
      { caption: '温度备注', value: '读数标注于同页，交接员须检查记录时间。' },
      { caption: '盐度参照', value: '统一放在工作稿交接清单末尾。' },
      { caption: '校准见证', value: '两次对照均按标尺下缘读数。' },
      { caption: '标尺复位', value: '退回器具箱前复核卡扣位置。' },
      { caption: '现场见闻', value: '调整于回水弯进行，照片与文字各有一份。' },
      { caption: '补测记录', value: '低温组继续使用原来站位。' },
      { caption: '核校责任', value: '交由观测组值班人归档。' },
      { caption: '附带材料', value: '空白参照板与标记贴留在本站。' }
    ]
  }
}
const shelf = essay('coordinates', '站位释义', 'writing', [
  run('东侧测线的基点是石槽外沿。'),
  run('潮线以三号标尺为准', 'strong'),
  run('，超过标尺覆盖范围的读数另列。')
])
const glossary = essay('glossary', '展签名词说明', 'writing', [
  run('回涌是沿护岸返向运动的水体。观众看到回涌标识时，可在同一展厅中查阅潮沟图例。')
])
export const baseEdition = {
  id: 'tidal-plates',
  revision: 'opening',
  title: '潮汐观测展板',
  summary: '入展前的工作校样 · 三个栏目',
  density: 'standard',
  lanes: [
    {
      id: 'foreshore', title: '近岸记录', subtitle: '现场采集与测线阅读',
      cards: [
        essay('tide-window', '清晨潮窗', 'writing', [
          run('清晨第一小时内潮滩退露，'), run('近岸泥面开始出现三段浅沟', 'em'),
          run('。看稿时请对照同区照片的取景线。')
        ]),
        shelf, postcard,
        essay('survey-time', '测线与作业时刻', 'field', [
          run('站位开放后，按样方编号顺序行走。绕行的距离应记在测线结束处。')
        ])
      ]
    },
    {
      id: 'crossings', title: '交界断面', subtitle: '样本、观测表与校准',
      cards: [
        charts, fold,
        essay('salinity', '低位盐度', 'field', [
          run('断面两端的低位盐度仅供比较，临时校准单独列出。')
        ], 'brass'),
        essay('archive-map', '断面图例', 'figures', [
          run('图例使用实线表示主航道，点线表示观测人员从护岸下行的路径。')
        ])
      ]
    },
    {
      id: 'pressroom', title: '上墙准备', subtitle: '题注与印版材料',
      cards: [
        glossary,
        essay('credits', '材料出处', 'writing', [
          run('图表与外框由潮线工作组绘制，所有站名以现场用语为准。')
        ]),
        essay('footing', '图版留白', 'figures', [
          run('图版下沿留给展签编辑。题注折行的位置应与图面保持适当距离。')
        ], 'indigo'),
        essay('readout', '复读提醒', 'writing', [
          run('交印前复读标尺说明和图例顺序，签发后留给展厅一份完整工作校样。')
        ])
      ]
    }
  ]
}

const revisedTable = {
  columns: [stationTable.columns[2], ...stationTable.columns.filter(column => column.id !== 'height')],
  rows: [stationTable.rows[2], stationTable.rows[0], stationTable.rows[1], ...stationTable.rows.slice(3)]
    .map(row => row.id === 'pier' ?
      { ...row, cells: { ...row.cells, time: '07:35', height: '1.46' } } : row)
}
const inletGuide = essay('tide-rules', '入场读图说明', 'writing', [
  run('在岸线总览和作业位置之间往返时，请先读总览。'),
  run('这页给出进入测线图的阅读顺序。', 'strong')
])
const replacement = {
  ...postcard,
  id: 'sand-glint',
  title: '湿沙反光',
  specimen: { ...postcard.specimen, code: 'SAND-15', description: '沿浅水与湿沙交界绘制的中性灰标线。' }
}
const card = (id, fields) => ({ type: 'card', card: id, fields })

export const revisions = [
  {
    id: 'lane-order', title: '区内换位', hint: '将站位释义排到清晨潮窗之前。',
    ops: [{ type: 'order', lane: 'foreshore', order: ['coordinates', 'tide-window', 'mud-mark', 'survey-time'] }]
  },
  {
    id: 'move-plate', title: '展件移区', hint: '将泥面印记移入交界断面，素材不变。',
    ops: [{ type: 'transfer', card: 'mud-mark', lane: 'crossings', index: 1 }]
  },
  {
    id: 'move-plate-again', title: '展件再移区', hint: '将泥面印记从交界断面转入上墙准备，核验多次移区的派单接续。',
    ops: [{ type: 'transfer', card: 'mud-mark', lane: 'pressroom', index: 0 }]
  },
  {
    id: 'quote-copy', title: '行文修订', hint: '补齐测线的前言，并改用新标尺。',
    ops: [card('coordinates', {
      runs: [run('标注坐标采用展厅图册顺序。东侧测线的基点是石槽外沿。'),
        run('潮线以四号标尺为准', 'strong'), run('，超过标尺覆盖范围的读数另列。')]
    })]
  },
  {
    id: 'convert-card', title: '展签换型', hint: '把名词说明换为名词对照表。',
    ops: [card('glossary', {
      kind: 'table',
      table: {
        columns: [{ id: 'term', title: '术语' }, { id: 'meaning', title: '释义' }],
        rows: [{ id: 'backwash', cells: { term: '回涌', meaning: '沿护岸返向运动的水体' } },
          { id: 'trace', cells: { term: '测线', meaning: '用于走读观测的路径' } }]
      }
    })]
  },
  {
    id: 'prepend-guide', title: '前部插页', hint: '在首栏顶部加入场地阅读说明。',
    ops: [{ type: 'splice', lane: 'foreshore', remove: [], insert: [inletGuide], index: 0 }]
  },
  {
    id: 'open-fold', title: '动态展开', hint: '展开校准附页，核查版面容纳能力。',
    ops: [card('equipment', { fold: { ...fold.fold, expanded: true } })]
  },
  {
    id: 'swap-plate', title: '图组撤换', hint: '撤下泥面印记，补上湿沙反光。',
    ops: [{ type: 'splice', lane: 'foreshore', remove: ['mud-mark'], insert: [replacement], index: 2 }]
  },
  {
    id: 'two-pass', title: '题注校正', hint: '更正清晨潮窗的题注，用于双策略试跑。',
    ops: [card('tide-window', {
      runs: [run('清晨潮位转落，'), run('滩面出现三道浅沟', 'em'), run('。照片以护岸西端为取景点。')]
    })]
  },
  {
    id: 'compact-proof', title: '紧凑版式', hint: '用窄版样张核对全部栏目。',
    ops: [{ type: 'edition', fields: { density: 'compact' } }]
  },
  {
    id: 'restamp', title: '转签修订', hint: '替换泥面印记的内部印记，印刷内容相同。',
    ops: [card('mud-mark', { stamp: '二校转签' })]
  },
  {
    id: 'table-correction', title: '观测表校正', hint: '突出水位并补记旧栈桥，站位也有换序。',
    ops: [card('stations', { table: revisedTable })]
  },
  {
    id: 'retag', title: '分类修订', hint: '站位观测表新列入现场组，低位盐度转入图表组。',
    ops: [card('stations', { tag: 'field' }), card('salinity', { tag: 'figures' })]
  }
]

export const rapidRevisions = [
  {
    id: 'copy-trial', title: '题注试版', base: 'opening',
    ops: [card('tide-window', { title: '清晨潮窗 · 试排', tone: 'brass' })]
  },
  {
    id: 'copy-release', title: '题注定版', base: 'copy-trial',
    ops: [card('tide-window', { title: '清晨潮窗 · 定稿', tone: 'indigo' }),
      card('coordinates', { tone: 'brass' })]
  }
]

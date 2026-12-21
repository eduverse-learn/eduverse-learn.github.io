/* EduVerse — formula sheets for the business and commerce subjects (Business, Accounting, Economics, Commerce, Travel and Tourism).
   window.EV_FORMULAS[<subject ref>] = [ { h: "Group heading", r: [ ["What it is", "formula (html)"], … ] }, … ]
   Original EduVerse sheets built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given. */
(function () {
  var N = window.EVN, f = N.f, F = window.EV_FORMULAS = window.EV_FORMULAS || {};
  var ABOUT = { h: 'About this sheet', r: [['Source', 'EduVerse-written revision sheet built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given.']] };

  /* ================= A Level Business 9609 (Cambridge) ================= */
  F['alevel/bus9609'] = [
    ABOUT,
    { h: 'Percentages and basic business arithmetic', r: [
      ['Percentage change', f('new value − old value', 'old value') + ' × 100'],
      ['Revenue and profit', 'revenue = quantity sold × selling price;&nbsp; profit = total revenue − total cost'],
      ['Added value', 'added value = selling price − cost of bought-in materials.&nbsp; It is not the same as profit'],
      ['Cost-plus price (mark-up)', 'price = cost + mark-up;&nbsp; with a % mark-up: price = cost × (1 + ' + f('mark-up %', '100') + ').&nbsp; The mark-up is a % of cost, not of price']
    ] },
    { h: 'Markets and company size', r: [
      ['Market share (%)', f('company sales', 'total market sales') + ' × 100'],
      ['Market growth (%)', f('change in total market sales', 'initial market sales') + ' × 100'],
      ['Market capitalisation', 'current share price × total number of shares issued']
    ] },
    { h: 'Elasticity of demand (price, income and promotion)', r: [
      ['Price elasticity of demand (PED)', f('% change in quantity demanded', '% change in price') + '.&nbsp; Usually negative: read the size ignoring the sign.&nbsp; PED &gt; 1: elastic;&nbsp; PED &lt; 1: inelastic;&nbsp; PED = 1: unitary'],
      ['PED and revenue', 'Elastic: a price fall raises revenue.&nbsp; Inelastic: a price rise raises revenue.&nbsp; Revenue = price × quantity, so work out both before and after'],
      ['Income elasticity of demand (YED)', f('% change in quantity demanded', '% change in income') + '.&nbsp; Positive = normal good (above 1 = luxury);&nbsp; negative = inferior good'],
      ['Promotional elasticity (PrED, also called AED)', f('% change in quantity demanded', '% change in promotion spending') + '.&nbsp; A low value means advertising is not very effective']
    ] },
    { h: 'People: workforce measures', r: [
      ['Labour turnover (%)', f('number of employees leaving in the year', 'average number employed') + ' × 100'],
      ['Labour productivity', 'output ÷ number of workers.&nbsp; Always say the time period (per week, per year)'],
      ['Absenteeism rate (%)', f('days lost to absence', 'total working days available') + ' × 100.&nbsp; Working days available = staff × working days per person'],
      ['Wastage (reject) rate (%)', f('output wasted or rejected', 'total output') + ' × 100'],
      ['Expectancy theory (Vroom)', 'motivational force = expectancy × instrumentality × valence.&nbsp; If any one is zero, the force is zero']
    ] },
    { h: 'Operations', r: [
      ['Capacity utilisation (%)', f('current output', 'maximum possible output') + ' × 100'],
      ['Capital productivity', 'output ÷ capital employed'],
      ['Average (unit) cost', 'average cost = total cost ÷ total output'],
      ['Re-order level (inventory control)', 're-order level = buffer inventory + (usage per day × lead time).&nbsp; Use the same time unit for usage and lead time'],
    ] },
    { h: 'Costs, contribution and break-even', r: [
      ['Total cost', 'total cost = fixed costs + variable costs'],
      ['Contribution per unit', 'selling price per unit − variable cost per unit.&nbsp; Total contribution = contribution per unit × output.&nbsp; A special order is worth accepting if its price is above variable cost per unit and there is spare capacity'],
      ['Break-even output', f('fixed costs', 'contribution per unit') + '.&nbsp; Divide by contribution, never by price'],
      ['Break-even revenue', 'break-even output × selling price'],
      ['Margin of safety (units)', 'actual (or planned) output − break-even output'],
      ['Margin of safety (%)', f('actual output − break-even output', 'actual output') + ' × 100'],
      ['Profit at a given output', 'profit = (actual output − break-even output) × contribution per unit = (output × contribution per unit) − fixed costs'],
      ['Output needed for a target profit', f('fixed costs + target profit', 'contribution per unit')],
    ] },
    { h: 'Cash flow, budgets and depreciation', r: [
      ['Net cash flow', 'cash inflows (receipts) − cash outflows (payments)'],
      ['Closing balance', 'closing balance = opening balance + net cash flow.&nbsp; It becomes next month\'s opening balance'],
      ['Variance', 'variance = actual − budget.&nbsp; Favourable (F) if it raises profit, adverse (A) if it lowers profit'],
      ['Straight-line depreciation (per year)', f('cost of asset − residual value', 'expected useful life in years') + '.&nbsp; A non-cash expense;&nbsp; net book value = cost − accumulated depreciation'],
      ['Inventory valuation', 'value at the lower of cost and net realisable value (NRV);&nbsp; NRV = expected selling price − costs of selling']
    ] },
    { h: 'Financial statements', r: [
      ['Gross profit', 'revenue − cost of sales'],
      ['Operating profit (profit from operations)', 'gross profit − operating expenses'],
      ['Profit before tax', 'operating profit − finance costs (interest)'],
      ['Profit for the year', 'profit before tax − tax'],
      ['Retained profit', 'profit for the year − dividends'],
      ['Working capital', 'current assets − current liabilities'],
      ['Capital employed', 'non-current liabilities + total equity (share capital + reserves)'],
    ] },
    { h: 'Profitability, liquidity and efficiency ratios', r: [
      ['Gross profit margin (%)', f('gross profit', 'revenue') + ' × 100'],
      ['Operating profit margin (%)', f('operating profit', 'revenue') + ' × 100'],
      ['Profit for the year margin (%)', f('profit for the year', 'revenue') + ' × 100'],
      ['Return on capital employed, ROCE (%)', f('operating profit', 'capital employed') + ' × 100.&nbsp; Uses profit before interest and tax'],
      ['Current ratio', f('current assets', 'current liabilities') + '.&nbsp; Write as x : 1 (rule of thumb about 1.5 to 2 : 1)'],
      ['Acid test (quick) ratio', f('current assets − inventory', 'current liabilities') + '.&nbsp; Write as x : 1 (rule of thumb about 1 : 1)'],
      ['Inventory turnover (times a year)', f('cost of sales', 'average inventory') + ';&nbsp; average inventory = ' + f('opening + closing inventory', '2') + '.&nbsp; Days to sell inventory = 365 ÷ turnover'],
      ['Trade receivables days', f('trade receivables', 'credit sales (revenue)') + ' × 365.&nbsp; Lower is better'],
      ['Trade payables days', f('trade payables', 'credit purchases (or cost of sales if not given)') + ' × 365.&nbsp; Higher keeps cash longer but may upset suppliers']
    ] },
    { h: 'Gearing and investor ratios', r: [
      ['Gearing (%)', f('non-current liabilities', 'capital employed') + ' × 100'],
      ['Earnings per share (EPS)', f('profit for the year', 'number of shares issued')],
      ['Price / earnings (P/E) ratio', f('current share price', 'earnings per share') + '.&nbsp; Shows how many years of profit investors pay for'],
      ['Dividend yield (%)', f('dividend per share', 'current share price') + ' × 100;&nbsp; dividend per share = ' + f('total dividends', 'number of shares') ],
      ['Dividend cover (times)', f('profit for the year', 'total dividends')]
    ] },
    { h: 'Investment appraisal', r: [
      ['Payback period', 'whole years before payback + ' + f('amount still to recover', 'cash inflow in the payback year') + '.&nbsp; Use cumulative cash flows; × 12 for months.&nbsp; Discounted payback does the same with the PVs'],
      ['Average annual profit', f('total net cash inflows − initial cost', 'number of years')],
      ['Average rate of return, ARR (Cambridge)', f('average annual profit', 'average investment') + ' × 100;&nbsp; average investment = ' + f('initial cost + residual value', '2') + '.&nbsp; Some questions divide by the initial investment instead: use the version the question or mark scheme implies, and state it'],
      ['Discount factor and present value', 'discount factor = ' + f('1', '(1 + r)<sup>n</sup>') + ' (r = discount rate as a decimal, n = year);&nbsp; present value (PV) = net cash flow × discount factor'],
      ['Net present value (NPV)', 'NPV = sum of all PVs − initial investment.&nbsp; Year 0 is not discounted. NPV &gt; 0: the project earns more than the required rate'],
    ] },
    { h: 'Decision trees', r: [
      ['Expected monetary value (EMV)', 'EMV = Σ (probability × payoff).&nbsp; The probabilities at one chance node add up to 1'],
      ['Net EMV of an option', 'net EMV = EMV − cost of the option.&nbsp; Choose the highest net EMV, then comment on risk']
    ] },
    { h: 'Critical path analysis (network diagrams)', r: [
      ['Earliest start time (EST) of a node', 'forward pass: the largest of (EST of start node + duration) over all arrows entering the node'],
      ['Latest finish time (LFT) of a node', 'backward pass: the smallest of (LFT of end node − duration) over all arrows leaving the node'],
      ['Total float', 'LFT of end node − EST of start node − duration'],
      ['Free float', 'EST of end node − EST of start node − duration'],
      ['Critical path', 'the activities with zero total float.&nbsp; Minimum project time = EST of the final node']
    ] },
    { h: 'Sales forecasting', r: [
      ['Centred moving average (trend)', 'four-quarter moving average = ' + f('sum of four consecutive quarters', '4') + ' (it sits between two quarters);&nbsp; trend = average of two adjacent moving averages, so it lines up with a quarter'],
      ['Seasonal variation', 'seasonal variation = actual sales − trend (centred moving average)'],
      ['Forecast for a quarter', 'extended trend + average seasonal variation for that quarter'],
      ['Weighted moving average', f('Σ (sales × weight)', 'Σ weights')]
    ] }
  ];
})();

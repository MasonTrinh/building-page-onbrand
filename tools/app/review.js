// Who says a page is on brand: the review part of a product, and the page that explains the process. Shares its helpers with app.js.
const REVIEW_STATE = {decided: 'Duyệt sau tranh cãi', none: 'Chưa kiểm duyệt', reviewing: 'Đang kiểm duyệt', fixing: 'Chưa đạt, đang sửa', failed: 'Chưa đạt', passed: 'Đạt kiểm duyệt'};
const REVIEW_LEVEL = {decided: 'clear', none: 'none', reviewing: 'none', fixing: 'leaning', failed: 'leaning', passed: 'clear'};
const CONFIRMED = ['Đã sửa, người xác nhận đồng ý', 'clear'];
const RULE_RESULT = {fail: ['Trượt', 'none'], partial: ['Đạt một phần', 'leaning'], pass: ['Đạt', 'clear']};
const FACT_KIND = {'wrong-number': 'Sai số', invented: 'Tự bịa', missing: 'Thiếu', contradiction: 'Mâu thuẫn'};
const ROLES = [
  ['Người đọc brand', 'Chỉ web thật của hãng', 'Trang em dựng', '12 đến 16 luật riêng của hãng. Mỗi luật chỉ vào một chỗ trên ảnh hoặc một số đo'],
  ['Người dựng', 'Web thật và bộ luật', 'Đáp án của các vai chấm', 'Trang loyalty'],
  ['Người đối chiếu', 'Bộ luật, ảnh hai bên, số máy đo', 'Lý do của người dựng', 'Từng luật đạt hay trượt, trượt ở chỗ nào'],
  ['Hai người chấm style', 'Chỉ ảnh trang đã dựng', 'Style em nhắm tới, bài của nhau', 'Đúng bộ câu hỏi dùng cho store thật, nên điểm so được với web thật'],
  ['Người bắt lỗi', 'Ảnh cắt từ web thật và trang dựng, trộn lẫn, không ghi nguồn', 'Ảnh nào là thật', 'Ảnh nào là giả, vì sao. Sau đó soát từng con số và câu chữ'],
  ['Người xác nhận', 'Lời chê vòng cuối và trang đã sửa', 'Chưa từng chấm trang đó', 'Lỗi còn hay hết. Người dựng nói “giữ nguyên” thì kiểm lại lý do']
];

function getReviewTag({review}) {
  const state = review?.state || 'none';
  return `<span class="level">${icon(REVIEW_LEVEL[state])}${REVIEW_STATE[state]}</span>`;
}

function renderReview(product) {
  const {review} = product;
  if (!review?.rounds.length) return '<p class="answer">Chưa có ai ngoài người dựng xem trang này.</p><p class="lead">Coi đây là bản nháp. <a href="#/review">Quy trình kiểm duyệt</a></p>';
  const latest = review.rounds.at(-1);
  if (!latest.isDone) return `<p class="answer"><span class="pulse"></span>Vòng ${latest.round} đang chấm.</p>${renderBrandRules(product)}`;
  const byResult = result => latest.checked.filter(item => item.result === result);
  const faulty = [...byResult('fail'), ...byResult('partial')];
  const bad = faulty.filter(({settled}) => !settled);
  const cleared = faulty.filter(({settled}) => settled);
  const passed = byResult('pass');
  return `<p class="answer">${getReviewAnswer(review)}</p>
${renderRoundResults(product)}
${renderDecision(review.decision)}
${bad.length ? `<section><h2>Luật chưa đạt</h2>${bad.map(item => renderRulePair(product, latest, item)).join('')}</section>` : ''}
${cleared.length ? `<section><h2>Chê ở vòng cuối, nay đã hết</h2><p class="lead">Ảnh bên phải là lúc bị chê. Người xác nhận đã xem lại trang mới.</p>${cleared.map(item => renderRulePair(product, latest, item)).join('')}</section>` : ''}
${renderFactFaults(latest)}
${renderBlind(product, latest)}
${latest.extra.length ? `<section class="split"><h2>Chỗ lạ ngoài bộ luật</h2>${renderList('', latest.extra.map(({note}) => note))}</section>` : ''}
${review.rounds.some(({answers}) => answers.length) ? `<section><h2>Người dựng đã làm gì</h2><table><thead><tr><th>Vòng</th><th>Lời chê</th><th>Xử lý</th></tr></thead><tbody>${review.rounds.flatMap(({round, answers}) => answers.map(({title, did, text}) => `<tr><td>${round}</td><td>${escapeHtml(title)}</td><td><strong>${did === 'fixed' ? 'Đã sửa.' : 'Giữ nguyên.'}</strong> ${escapeHtml(text)}</td></tr>`)).join('')}</tbody></table></section>` : ''}
${passed.length ? `<section><h2>Luật đã đạt <span class="soft">${passed.length}</span></h2><table><thead><tr><th>Luật của hãng</th><th>Thấy gì trên trang</th></tr></thead><tbody>${passed.map(item => `<tr><td>${escapeHtml(getRule(review, item).rule)}</td><td>${escapeHtml(item.note)}</td></tr>`).join('')}</tbody></table></section>` : ''}
<p class="lead"><a href="#/review">Các vai kiểm duyệt làm việc thế nào</a></p>`;
}

function getReviewAnswer({state, rounds, decision}) {
  const {failed, openFacts, sameStyle, checked} = rounds.at(-1);
  const partial = checked.filter(({result}) => result === 'partial').length;
  if (state === 'passed') return `Đạt sau ${rounds.length} vòng. ${partial ? `Còn ${partial} luật mới đạt một phần, xem bên dưới.` : 'Không còn luật nào trượt.'}`;
  if (state === 'decided') return `Người chấm chưa cho đạt. ${decision.by === 'owner' ? 'Anh đã duyệt' : 'Em đã quyết cho qua'} sau khi nghe hai bên.`;
  const reasons = [failed && `${failed} luật trượt`, openFacts && `${openFacts} chỗ sai hoặc thiếu thông tin`, !sameStyle && 'khác style với web thật'].filter(Boolean).join(', ');
  return `Chưa đạt ở vòng ${rounds.length}: ${reasons}.`;
}

function renderDecision(decision) {
  if (!decision) return '';
  const rows = [['Tranh cãi về', decision.about], ['Người chấm nói', decision.reviewers], ['Người dựng nói', decision.maker], ['Vì sao cho qua', decision.why], ['Ai quyết', `${decision.by === 'owner' ? 'Anh' : 'Em'}, ngày ${decision.date}`]];
  return `<section><h2>Tranh cãi đã xử</h2><table><tbody>${rows.map(([name, text]) => `<tr><td>${name}</td><td>${escapeHtml(text)}</td></tr>`).join('')}</tbody></table></section>`;
}

function renderRoundResults({review}) {
  const count = (list, wanted) => list.filter(({result}) => result === wanted).length;
  const name = best => best ? `${styleById[best.style].name} ${showPoints(best.points)} điểm` : 'chưa chấm';
  const rows = [
    ['Người đối chiếu', round => `${count(round.checked, 'pass')} đạt, ${count(round.checked, 'partial')} một phần, ${count(round.checked, 'fail')} trượt`],
    ['Hai người chấm style', round => `${name(round.pageBest)}. Web thật: ${name(round.realBest)}`],
    ['Người bắt lỗi, xem ảnh trộn', round => { const made = round.blind.filter(({is}) => is === 'fake'); return `Nhận ra ${made.filter(({guess, look}) => guess === 'fake' && look).length}/${made.length} ảnh trang dựng nhờ hình thức`; }],
    ['Người bắt lỗi, soát thông tin', round => round.facts.length ? `${round.facts.length} chỗ` : 'Không thấy lỗi']
  ];
  return `<section><table><thead><tr><th>Vai</th>${review.rounds.map(({round}) => `<th>Vòng ${round}</th>`).join('')}</tr></thead><tbody>${rows.map(([role, show]) => `<tr><td>${role}</td>${review.rounds.map(round => `<td>${round.isDone ? show(round) : 'đang chấm'}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
}

function renderRulePair({id, review}, {madeId}, item) {
  const rule = getRule(review, item);
  const [text, level] = item.settled ? CONFIRMED : RULE_RESULT[item.result];
  return `<article class="pair"><h3><span class="level">${icon(level)}${text}</span></h3><p class="answer">${escapeHtml(rule.rule)}</p><div class="wall">${renderCrop({site: id, tile: rule.tile, at: rule.at ?? 0, note: `Web thật: ${rule.proof}`}, false)}${renderCrop({site: madeId, tile: item.tile, at: item.at ?? 0, note: `Trang dựng: ${item.note}`}, false)}</div></article>`;
}

function renderFactFaults({facts, words}) {
  if (!facts.length && !words.length) return '';
  return `<section><h2>Thông tin và câu chữ</h2><table><thead><tr><th>Loại</th><th>Trên trang</th><th>Vì sao</th><th>Hiện giờ</th></tr></thead><tbody>${facts.map(({kind, page, source, note, settled}) => `<tr><td>${FACT_KIND[kind] || kind}</td><td>${escapeHtml(page || '')}</td><td>${escapeHtml(note)}${source ? ` <span class="soft">Nguồn ghi: ${escapeHtml(source)}</span>` : ''}</td><td>${settled ? 'Đã xác nhận xong' : 'Còn mở'}</td></tr>`).join('')}${words.map(({page, note}) => `<tr><td>Lời văn</td><td>${escapeHtml(page)}</td><td>${escapeHtml(note)}</td><td>Góp ý, không tính điểm</td></tr>`).join('')}</tbody></table></section>`;
}

function renderBlind({id}, {round, blind}) {
  const name = {real: 'Web thật', fake: 'Trang dựng'};
  return `<section><h2>Bài thử trộn ảnh</h2><p class="lead">Người bắt lỗi xem các ảnh này mà không biết nguồn. Dòng đậm là nguồn thật.</p><div class="wall four">${blind.map(({picture, is, guess, look, topic}) => `<figure><div class="shot"><img src="/review/${id}/${round}/${picture}.jpg" alt="" loading="lazy"></div><figcaption><strong>${name[is]}.</strong> Đoán ${is === guess ? 'đúng' : 'sai'}. ${escapeHtml(look || (topic ? `Chỉ nhờ nội dung: ${topic}` : ''))}</figcaption></figure>`).join('')}</div></section>`;
}

function renderBrandRules({id, review: {rules}}) {
  return rules.length ? `<section><h2>Bộ luật của hãng</h2><div class="wall rules">${rules.map(({part, rule, tile, at, proof}) => `<article>${renderCrop({site: id, tile, at: at ?? 0, note: proof}, false)}<div class="text"><h3>${escapeHtml(part)}</h3><p>${escapeHtml(rule)}</p></div></article>`).join('')}</div></section>` : '';
}

function showReviewMethod() {
  main.innerHTML = `${renderHead('Review', 'Người dựng không được tự khen. Trang chỉ “đạt” khi các vai khác đã soi và không còn lỗi.')}
<section><h2>Sáu vai, mỗi vai một agent riêng</h2><table><thead><tr><th>Vai</th><th>Được xem</th><th>Không được xem</th><th>Phải trả về</th></tr></thead><tbody>${ROLES.map(row => `<tr>${row.map((text, index) => `<td>${index ? text : `<strong>${text}</strong>`}</td>`).join('')}</tr>`).join('')}</tbody></table></section>
<section class="split"><h2>Khi nào thì đạt</h2><div><ol><li>Không luật nào của hãng bị trượt. Luật đạt một phần vẫn liệt kê cho anh xem.</li><li>Không còn số sai hay thông tin tự bịa.</li><li>Trang dựng ra cùng style với web thật khi chấm bằng cùng bộ câu hỏi.</li></ol><p>Bài thử trộn ảnh chỉ để tìm chỗ lộ, không tính đạt hay trượt. Chữ “points” trên trang loyalty đã đủ lộ nguồn, nên em chỉ đếm khi họ nhận ra nhờ hình thức.</p></div></section>
<section class="split"><h2>Một vòng chạy thế nào</h2><div><ol><li>Máy soát lỗi kỹ thuật: tràn chữ, chữ khó đọc, nút quá nhỏ. Qua bước này chưa nói gì về đúng brand.</li><li>Máy chụp trang dựng y như chụp web thật, rồi so phông, màu, góc và bóng.</li><li>Các vai chấm làm cùng lúc và không thấy bài của nhau.</li><li>Người dựng sửa, hoặc giữ nguyên nhưng phải đưa ảnh hay số đo.</li><li>Tối đa 3 vòng. Còn cãi nhau thì em quyết, ghi lại ý hai bên và lý do. Trang đó hiện “Duyệt sau tranh cãi”, không hiện “Đạt”. Số sai hay thông tin tự bịa thì phải sửa, không được cho qua.</li></ol></div></section>
${reviewerTest ? renderPlanted(reviewerTest) : ''}
${products.some(({isMade}) => isMade) ? `<section><h2>Kết quả từng trang</h2><table><thead><tr><th>Trang</th><th>Kết quả</th><th>Số vòng</th></tr></thead><tbody>${products.filter(({isMade}) => isMade).map(product => `<tr><td><a href="${partUrl(product, 'review')}">${getNumberedName(product)}</a></td><td>${getReviewTag(product)}</td><td>${product.review?.rounds.length || 0}</td></tr>`).join('')}</tbody></table></section>` : ''}
<section class="split"><h2>Điểm yếu còn lại</h2><div><ul><li>Mọi vai đều là AI cùng loại, có thể cùng mù một chỗ. Mắt anh vẫn là bước cuối.</li><li>Bộ luật chủ yếu viết từ trang chủ bản máy tính.</li><li>Con số 12 đến 16 luật và 3 vòng là lựa chọn trong quy trình, không có nghiên cứu đứng sau.</li></ul></div></section>`;
}

function renderPlanted({name, planted}) {
  const caught = planted.filter(({caughtBy}) => caughtBy?.length).length;
  const isChecked = planted.some(({caughtBy}) => caughtBy);
  return `<section><h2>Thử người chấm bằng lỗi cài sẵn</h2><p class="lead">Em làm một bản ${name} có ${planted.length} lỗi cố ý và đưa cho họ như trang bình thường. ${isChecked ? `Bắt được ${caught}/${planted.length}.` : 'Đang chấm.'}</p><table><thead><tr><th>Lỗi cài vào</th><th>Ai bắt được</th></tr></thead><tbody>${planted.map(({text, caughtBy}) => `<tr><td>${escapeHtml(text)}</td><td>${caughtBy?.length ? escapeHtml(caughtBy.join(', ')) : isChecked ? '<strong>Không ai</strong>' : ''}</td></tr>`).join('')}</tbody></table></section>`;
}

function getRule({rules}, {id}) {
  return rules.find(rule => rule.id === id) || {rule: id, proof: '', tile: null, at: 0};
}

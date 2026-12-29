// Every layout a block can take. One block = one markup and one set of data; a layout only arranges it (see layouts.css).
export const BLOCKS = [
  {id: 'hero', name: 'Hero', layouts: [
    ['full', 'Ảnh tràn màn hình', 'Khi hãng có ảnh ngang đẹp, chừa được chỗ cho chữ.'],
    ['split', 'Nửa ảnh, nửa chữ', 'Hợp với hầu hết hãng. Ảnh dọc hay vuông đều dùng được.'],
    ['poster', 'Chỉ có chữ, thật to', 'Khi hãng mạnh về chữ, hoặc chưa có ảnh đẹp.'],
    ['under', 'Chữ trên, ảnh dài ở dưới', 'Kiểu tạp chí: đọc trước, xem ảnh sau.']]},
  {id: 'accountDashboard', name: 'Your account', member: true, layouts: [
    ['line', 'Một dòng gọn', 'Khi muốn khách thấy quà ngay, không chiếm chỗ.'],
    ['big', 'Số điểm thật to', 'Khi điểm là thứ khách vào để xem.'],
    ['split', 'Điểm bên trái, tiến độ bên phải', 'Khi cả điểm và hạng đều quan trọng.']]},
  {id: 'myRewards', name: 'My rewards', member: true, layouts: [
    ['rows', 'Từng dòng', 'Khách giữ nhiều mã vẫn dễ đọc.'],
    ['cards', 'Ô có ảnh', 'Khi quà là sản phẩm có ảnh.'],
    ['side', 'Tên khối bên trái, mã bên phải', 'Khi khách thường chỉ giữ một, hai mã.']]},
  {id: 'howItWorks', name: 'How it works', layouts: [
    ['columns', 'Ba cột', 'Đọc nhanh, quen mắt.'],
    ['lines', 'Từng dòng, số to', 'Khi trang dùng nhiều đường kẻ.'],
    ['photo', 'Ảnh to bên cạnh', 'Khi hãng có ảnh người hoặc ảnh sản phẩm đẹp.'],
    ['sentence', 'Một đoạn chữ to', 'Ít thành phần nhất, đọc như một câu.']]},
  {id: 'redeemProgram', name: 'Redeem', layouts: [
    ['shelf', 'Kệ 4 ô', 'Giống trang sản phẩm của shop.'],
    ['feature', 'Một quà lớn, các quà nhỏ', 'Khi có một quà muốn khoe.'],
    ['swipe', 'Vuốt ngang, ảnh to', 'Nhiều quà mà trang vẫn ngắn.'],
    ['menu', 'Danh sách như thực đơn', 'Khi phần lớn quà là tiền giảm, không có ảnh.'],
    ['steps', 'Xếp theo mốc điểm', 'Cho thấy tích thêm thì được gì.']]},
  {id: 'earn', name: 'Ways to earn', layouts: [
    ['rows', 'Danh sách hai cột', 'Nhiều cách kiếm điểm vẫn gọn.'],
    ['cells', 'Ô có số điểm to', 'Khi muốn khoe số điểm.'],
    ['index', 'Tên thật to, từng dòng', 'Kiểu poster. Hợp khi có ít hơn 8 cách.'],
    ['side', 'Tên khối bên trái, danh sách bên phải', 'Kiểu tạp chí, thoáng.'],
    ['swipe', 'Vuốt ngang', 'Ngắn nhất.'],
    ['covers', 'Ô ảnh, chữ nằm trên ảnh', 'Khi hãng có nhiều ảnh đẹp. Cách nào thiếu ảnh thì hiện nền màu.'],
    ['stamps', 'Thẻ đóng dấu', 'Làm xong là được đóng dấu. Hình con dấu theo hãng.'],
    ['pick', 'Rê vào tên, chi tiết hiện bên cạnh', 'Ít chữ trên màn hình mà vẫn đủ thông tin.'],
    ['receipt', 'Tờ hoá đơn', 'Một cột hẹp ở giữa, đọc từ trên xuống.'],
    ['flow', 'Chữ to chảy thành đoạn', 'Khi hãng mạnh về chữ, tên ngắn.']]},
  {id: 'milestones', name: 'Milestones', layouts: [
    ['track', 'Đường đi có các chặng', 'Rõ nhất về tiến độ.'],
    ['photo', 'Ảnh bên cạnh', 'Khi muốn mốc này nổi bật.'],
    ['line', 'Một dòng', 'Khi chỉ có một mốc nhỏ.']]},
  {id: 'tiers', name: 'VIP tiers', layouts: [
    ['table', 'Bảng kẻ mảnh', 'So các hạng rõ nhất khi có nhiều quyền lợi.'],
    ['photos', 'Ảnh lớn, không khung', 'Khi mỗi hạng có ảnh riêng.'],
    ['path', 'Đường đi theo số tiền', 'Cho khách thấy mình đang ở đâu.'],
    ['lines', 'Mỗi hạng một dòng to', 'Khi mỗi hạng chỉ có một, hai quyền lợi.']]},
  {id: 'referral', name: 'Refer a friend', layouts: [
    ['photo', 'Ảnh bên cạnh', 'Khi hãng có ảnh bạn bè, người dùng.'],
    ['banner', 'Dải màu của hãng', 'Tạo điểm nghỉ giữa trang.'],
    ['pair', 'Bạn nhận, mình nhận', 'Hai con số nói thay lời.']]},
  {id: 'faq', name: 'FAQ', layouts: [
    ['fold', 'Bấm để mở', 'Nhiều câu hỏi vẫn ngắn.'],
    ['side', 'Tên khối bên trái', 'Lấp được chỗ trống trên màn hình rộng.'],
    ['open', 'Mở sẵn, hai cột', 'Khi có ít câu, trả lời ngắn.']]}
];

// Four whole pages. Each one changes the order of the blocks as well as their layouts.
export const PAGES = [
  {id: 'rewards', name: 'Quà lên trước', why: 'Mở trang là thấy quà.', blocks: {hero: 'split', accountDashboard: 'line', redeemProgram: 'feature', howItWorks: 'columns', myRewards: 'cards', earn: 'covers', tiers: 'photos', referral: 'banner', milestones: 'line', faq: 'side'}},
  {id: 'list', name: 'Danh sách', why: 'Chữ, dòng kẻ mảnh, nhiều khoảng trống.', blocks: {hero: 'under', accountDashboard: 'split', howItWorks: 'lines', earn: 'pick', redeemProgram: 'menu', myRewards: 'side', tiers: 'table', milestones: 'track', referral: 'pair', faq: 'side'}},
  {id: 'poster', name: 'Poster', why: 'Chữ rất to, ảnh tràn, quà vuốt ngang.', blocks: {hero: 'full', howItWorks: 'sentence', accountDashboard: 'big', redeemProgram: 'swipe', earn: 'stamps', referral: 'banner', tiers: 'lines', milestones: 'photo', myRewards: 'rows', faq: 'fold'}},
  {id: 'journey', name: 'Hành trình', why: 'Hạng và mốc lên đầu, quà xếp theo mốc điểm.', blocks: {hero: 'poster', tiers: 'path', accountDashboard: 'split', milestones: 'photo', howItWorks: 'photo', redeemProgram: 'steps', myRewards: 'cards', earn: 'cells', referral: 'photo', faq: 'open'}}
];
